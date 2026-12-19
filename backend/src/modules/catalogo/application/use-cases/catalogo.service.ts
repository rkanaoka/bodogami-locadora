import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@/shared/infrastructure/database/prisma.service';
import {
  faixaComplexidade, FAIXAS_COMPLEXIDADE, facetas, filtrar, FiltrosCatalogo, JogoCatalogo, resumirJogo, RespostasSugestao, sugerir,
} from '@/modules/catalogo/domain/catalogo';

const TTL = 30_000;

/**
 * Catálogo público. São ~1.000 títulos: a lista fica em memória por 30s e os
 * filtros rodam aqui, sem ir à Neon a cada clique. Toda escrita chama `invalidate()`.
 */
@Injectable()
export class CatalogoService {
  private cache: { at: number; jogos: Promise<JogoCatalogo[]> } | null = null;

  constructor(private readonly prisma: PrismaService) {}

  invalidate() { this.cache = null; }

  private todos(): Promise<JogoCatalogo[]> {
    if (!this.cache || Date.now() - this.cache.at > TTL) {
      const entry = { at: Date.now(), jogos: this.carregar() };
      this.cache = entry;
      entry.jogos.catch(() => { if (this.cache === entry) this.cache = null; });
    }
    return this.cache.jogos;
  }

  private async carregar(): Promise<JogoCatalogo[]> {
    const games = await this.prisma.boardgame.findMany({
      where: { active: true, copies: { some: { active: true, status: { not: 'EXTRAVIADO' } } } },
      select: {
        id: true, slug: true, name: true, altNames: true, imageUrl: true, minPlayers: true, maxPlayers: true, playTime: true, minAge: true,
        complexity: true, rating: true, designers: true, mechanics: true, bggCategories: true, tags: true, featured: true, createdAt: true,
        copies: { where: { active: true, status: { not: 'EXTRAVIADO' } }, include: { priceCategory: true, _count: { select: { rentals: true } } } },
      },
    });
    return games.map((g) => resumirJogo({
      ...g,
      complexity: g.complexity === null ? null : Number(g.complexity),
      rating: g.rating === null ? null : Number(g.rating),
      rentCount: g.copies.reduce((n, c) => n + c._count.rentals, 0),
      copies: g.copies.map((c) => ({
        id: c.id, status: c.status,
        price: c.priceCategory ? Number(c.priceCategory.price) : null,
        categorySlug: c.priceCategory?.slug ?? null, categoryName: c.priceCategory?.name ?? null,
      })),
    }));
  }

  private publico(j: JogoCatalogo) {
    const { search, createdAt, categorySlugs, rentCount, featured, designers, mechanics, bggCategories, ...card } = j;
    return { ...card, faixa: faixaComplexidade(j.complexity)?.label ?? null };
  }

  async listar(f: FiltrosCatalogo, page: number, perPage: number) {
    const lista = filtrar(await this.todos(), f);
    return {
      total: lista.length, page, pages: Math.max(1, Math.ceil(lista.length / perPage)),
      items: lista.slice((page - 1) * perPage, page * perPage).map((j) => this.publico(j)),
    };
  }

  async filtros() {
    const [jogos, categorias] = await Promise.all([
      this.todos(),
      this.prisma.priceCategory.findMany({ where: { active: true }, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] }),
    ]);
    return {
      ...facetas(jogos),
      total: jogos.length,
      categorias: categorias.map((c) => ({ slug: c.slug, name: c.name, price: c.price })),
      complexidades: FAIXAS_COMPLEXIDADE.map(({ key, label }) => ({ key, label })),
    };
  }

  async inicio() {
    const jogos = await this.todos();
    const comFoto = jogos.filter((j) => j.imageUrl);
    const destaques = comFoto.filter((j) => j.featured);
    const livres = comFoto.filter((j) => j.situacao === 'DISPONIVEL');
    return {
      total: jogos.length,
      disponiveis: jogos.filter((j) => j.situacao === 'DISPONIVEL').length,
      destaques: (destaques.length >= 4 ? destaques : filtrar(livres, { ordem: 'melhor_avaliados' })).slice(0, 8).map((j) => this.publico(j)),
      maisAlugados: filtrar(comFoto, { ordem: 'mais_alugados' }).filter((j) => j.rentCount > 0).slice(0, 8).map((j) => this.publico(j)),
      novidades: filtrar(comFoto, { ordem: 'novidades' }).slice(0, 8).map((j) => this.publico(j)),
    };
  }

  async detalhe(slug: string) {
    const jogos = await this.todos();
    const jogo = jogos.find((j) => j.slug === slug);
    if (!jogo) throw new NotFoundException('Jogo não encontrado.');
    const extra = await this.prisma.boardgame.findUnique({
      where: { id: jogo.id }, select: { description: true, altNames: true, publisher: true },
    });
    const parecidos = jogos
      .filter((j) => j.id !== jogo.id)
      .map((j) => ({ j, n: j.tags.filter((t) => jogo.tags.includes(t)).length + 2 * j.mechanics.filter((m) => jogo.mechanics.includes(m)).length }))
      .filter((x) => x.n > 0)
      .sort((a, b) => b.n - a.n || (b.j.rating ?? 0) - (a.j.rating ?? 0))
      .slice(0, 4).map((x) => this.publico(x.j));
    return {
      ...this.publico(jogo), ...extra,
      designers: jogo.designers, mechanics: jogo.mechanics, bggCategories: jogo.bggCategories,
      parecidos,
    };
  }

  async porIds(ids: string[]) {
    return (await this.todos()).filter((j) => ids.includes(j.id)).map((j) => this.publico(j));
  }

  async sugestoes(r: RespostasSugestao) {
    return sugerir(await this.todos(), r).map((j) => this.publico(j));
  }

  async slugs() {
    return (await this.todos()).map((j) => j.slug);
  }
}
