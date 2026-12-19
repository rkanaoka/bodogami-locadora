import { randomUUID } from 'crypto';
import { mkdirSync } from 'fs';
import { join, resolve } from 'path';
import * as cheerio from 'cheerio';
import sharp from 'sharp';
import { CopyStatus, PrismaClient } from '@prisma/client';
import { slugify } from '@/shared/domain/text';

/**
 * Traz o acervo publicado no site atual (bodogami.acervodejogos.com.br) para o banco.
 *
 *   node dist/scripts/import-acervo [--limite 40] [--pausa 400]
 *
 * Lê as páginas listadas no sitemap, uma por vez. Pode ser interrompido e rodado de
 * novo: páginas já importadas são puladas. O que não é público (localização, anotações,
 * cópias em manutenção, clientes, aluguéis) não vem por aqui.
 */
const ORIGEM = 'https://bodogami.acervodejogos.com.br';
const UPLOADS = resolve(process.env.UPLOAD_DIR ?? 'uploads');

const arg = (nome: string, padrao: number) => {
  const i = process.argv.indexOf(`--${nome}`);
  return i > 0 ? Number(process.argv[i + 1]) : padrao;
};
const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function baixar(url: string): Promise<Response> {
  for (let tentativa = 1; ; tentativa++) {
    const res = await fetch(url, { signal: AbortSignal.timeout(30_000) }).catch((e) => e as Error);
    if (res instanceof Response && res.ok) return res;
    if (tentativa === 3) throw new Error(res instanceof Response ? `HTTP ${res.status}` : res.message);
    await espera(2000 * tentativa);
  }
}

async function salvarImagem(url: string): Promise<string | null> {
  try {
    const name = `${randomUUID()}.webp`;
    await sharp(Buffer.from(await (await baixar(url)).arrayBuffer()))
      .resize(900, 900, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toFile(join(UPLOADS, name));
    return `/uploads/${name}`;
  } catch {
    return null;
  }
}

export function lerPagina(html: string) {
  const $ = cheerio.load(html);
  const main = $('main');
  const texto = (el: cheerio.Cheerio<any>) => el.text().replace(/\s+/g, ' ').trim();
  const name = texto(main.find('h1').first());
  if (!name) return null;

  const produto = $('script[type="application/ld+json"]').toArray()
    .map((s) => { try { return JSON.parse($(s).text()); } catch { return null; } })
    .find((j) => j?.['@type'] === 'Product');
  const corpo = texto(main);
  const num = (re: RegExp) => { const m = corpo.match(re); return m ? Number(m[1].replace(',', '.')) : null; };
  const links = (parte: string) => [...new Set(main.find('a').toArray()
    .filter((a) => decodeURIComponent($(a).attr('href') ?? '').includes(parte)).map((a) => texto($(a))).filter(Boolean))];

  // As pílulas do topo ("2–6 jogadores", "30 min", "8+") não têm classe própria; o texto identifica cada uma.
  const pilulas = main.find('span').toArray().map((s) => texto($(s)));
  const pilula = (re: RegExp) => pilulas.map((p) => p.match(re)).find(Boolean) ?? null;
  const jogadores = pilula(/^(\d+)(?:\s*[–-]\s*(\d+))?\+?\s*jogador(?:es)?$/);
  const alternativos = main.find('div').toArray().map((d) => texto($(d))).find((t) => t.startsWith('Nomes alternativos:'));
  const sobre = main.find('h2').filter((_, h) => texto($(h)) === 'Sobre o jogo').first().next();
  sobre.find('br').replaceWith('\n');
  const precoTexto = texto(main.find('[data-rental-price]').first()).match(/([\d.]+(?:,\d+)?)/);

  return {
    name,
    categoria: texto(main.find('h1').first().nextAll('p').first()).match(/^Categoria (.+)$/i)?.[1] ?? null,
    preco: precoTexto ? Number(precoTexto[1].replace(/\./g, '').replace(',', '.')) : null,
    disponivel: /InStock$/.test(produto?.offers?.availability ?? ''),
    imagem: (main.find('[data-show-gallery-target="main"]').attr('src') ?? produto?.image ?? null) as string | null,
    publisher: (produto?.brand?.name ?? null) as string | null,
    minPlayers: jogadores ? Number(jogadores[1]) : null,
    maxPlayers: jogadores ? Number(jogadores[2] ?? jogadores[1]) : null,
    playTime: Number(pilula(/^(\d+)\s*min$/)?.[1]) || null,
    minAge: Number(pilula(/^(\d+)\+$/)?.[1]) || null,
    rating: num(/★\s*(\d+(?:,\d+)?)/),
    complexity: num(/·\s*(\d,\d+)\/5/),
    designers: links('with_any_bgg_designers'),
    bggCategories: links('with_any_bgg_categories'),
    mechanics: links('with_any_bgg_mechanisms'),
    tags: links('?tag='),
    altNames: alternativos?.replace('Nomes alternativos:', '').trim() || null,
    description: sobre.text().replace(/\u00a0/g, ' ').replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n\n').trim() || null,
  };
}

async function main() {
  const prisma = new PrismaClient();
  mkdirSync(UPLOADS, { recursive: true });
  const limite = arg('limite', Infinity);
  const pausa = arg('pausa', 400);

  const sitemap = await (await baixar(`${ORIGEM}/sitemap.xml`)).text();
  const slugs = [...new Set([...sitemap.matchAll(/\/boardgames\/([^<\s]+)<\/loc>/g)].map((m) => m[1]))];
  const feitos = new Set((await prisma.copy.findMany({ where: { legacySlug: { not: null } }, select: { legacySlug: true } })).map((c) => c.legacySlug));
  const fila = slugs.filter((s) => !feitos.has(s)).slice(0, limite);
  console.log(`${slugs.length} páginas no site, ${feitos.size} já importadas, ${fila.length} a importar.`);

  let ok = 0;
  const falhas: string[] = [];
  for (const legacySlug of fila) {
    try {
      const p = lerPagina(await (await baixar(`${ORIGEM}/boardgames/${legacySlug}`)).text());
      if (!p) throw new Error('página sem jogo');

      let priceCategoryId: string | null = null;
      if (p.categoria && p.preco !== null) {
        const slug = slugify(p.categoria);
        const cat = await prisma.priceCategory.upsert({ where: { slug }, update: {}, create: { slug, name: p.categoria, price: p.preco, sortOrder: Number(p.categoria.match(/\((\d+)\)$/)?.[1] ?? 50) } });
        if (Number(cat.price) !== p.preco) console.warn(`  ! ${p.name}: R$ ${p.preco} no site atual, mas ${cat.name} custa R$ ${cat.price}`);
        priceCategoryId = cat.id;
      }
      // Sem preço = só para jogar na loja. Com preço e fora de estoque, o site não diz o motivo: entra como indisponível.
      const status: CopyStatus = p.preco === null ? 'COPIA_FIXA' : p.disponivel ? 'DISPONIVEL' : 'INDISPONIVEL';

      let game = await prisma.boardgame.findFirst({ where: { name: p.name }, include: { copies: { select: { number: true } } } });
      if (!game) {
        const { categoria, preco, disponivel, imagem, ...dados } = p;
        const base = slugify(p.name);
        const slug = await prisma.boardgame.findUnique({ where: { slug: base } }) ? slugify(legacySlug) + '-' + randomUUID().slice(0, 4) : base;
        game = await prisma.boardgame.create({
          data: { ...dados, slug, imageUrl: imagem ? await salvarImagem(imagem) : null }, include: { copies: { select: { number: true } } },
        });
      }
      await prisma.copy.create({
        data: { boardgameId: game.id, legacySlug, status, priceCategoryId, number: Math.max(0, ...game.copies.map((c) => c.number)) + 1 },
      });
      ok++;
      if (ok % 25 === 0) console.log(`  ${ok}/${fila.length}`);
    } catch (e) {
      falhas.push(`${legacySlug}: ${(e as Error).message}`);
    }
    await espera(pausa);
  }
  console.log(`✓ ${ok} cópias importadas.${falhas.length ? ` ${falhas.length} falharam (rode de novo para tentar):\n  ${falhas.join('\n  ')}` : ''}`);
  await prisma.$disconnect();
}

if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
