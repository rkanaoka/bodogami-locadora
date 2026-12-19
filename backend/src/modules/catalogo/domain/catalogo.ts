import { CopyStatus } from '@prisma/client';
import { normalize } from '@/shared/domain/text';

/** Regras do catálogo público: funções puras sobre os jogos já carregados. */

export type SituacaoJogo = 'DISPONIVEL' | 'ALUGADO' | 'RESERVADO' | 'COPIA_FIXA' | 'INDISPONIVEL';

export interface CopiaResumo {
  id: string; status: CopyStatus; price: number | null; categorySlug: string | null; categoryName: string | null;
}

export interface JogoResumo {
  id: string; slug: string; name: string; altNames: string | null; imageUrl: string | null;
  minPlayers: number | null; maxPlayers: number | null; playTime: number | null; minAge: number | null;
  complexity: number | null; rating: number | null;
  designers: string[]; mechanics: string[]; bggCategories: string[]; tags: string[];
  featured: boolean; createdAt: Date; rentCount: number; copies: CopiaResumo[];
}

export interface JogoCatalogo extends Omit<JogoResumo, 'copies' | 'altNames' | 'createdAt'> {
  situacao: SituacaoJogo; price: number | null; category: string | null; categorySlugs: string[];
  temCopiaFixa: boolean; search: string; createdAt: number;
}

export const FAIXAS_COMPLEXIDADE = [
  { key: 'leve', label: 'Leve', max: 2 },
  { key: 'medio_leve', label: 'Médio-leve', max: 2.5 },
  { key: 'medio', label: 'Médio', max: 3 },
  { key: 'medio_pesado', label: 'Médio-pesado', max: 3.75 },
  { key: 'pesado', label: 'Pesado', max: Infinity },
] as const;

export function faixaComplexidade(peso: number | null) {
  return peso ? FAIXAS_COMPLEXIDADE.find((f) => peso <= f.max) ?? null : null;
}

/** A cópia que o cliente leva: a disponível mais barata entre as que têm preço. */
export function escolherCopia<T extends Pick<CopiaResumo, 'status' | 'price'>>(copies: T[]): T | null {
  return copies
    .filter((c) => c.status === 'DISPONIVEL' && c.price !== null)
    .sort((a, b) => a.price! - b.price!)[0] ?? null;
}

export function resumirJogo(jogo: JogoResumo): JogoCatalogo {
  const { copies, altNames, createdAt, ...rest } = jogo;
  const tem = (s: CopyStatus) => copies.some((c) => c.status === s);
  const livre = escolherCopia(copies);
  const situacao: SituacaoJogo = livre ? 'DISPONIVEL'
    : tem('ALUGADO') ? 'ALUGADO'
    : tem('RESERVADO') ? 'RESERVADO'
    : tem('COPIA_FIXA') ? 'COPIA_FIXA'
    : 'INDISPONIVEL';

  // Jogo alugado continua mostrando quanto custa quando voltar.
  const referencia = livre ?? copies
    .filter((c) => c.price !== null && (c.status === 'ALUGADO' || c.status === 'RESERVADO'))
    .sort((a, b) => a.price! - b.price!)[0] ?? null;

  return {
    ...rest,
    createdAt: createdAt.getTime(),
    situacao,
    price: referencia?.price ?? null,
    category: referencia?.categoryName ?? null,
    categorySlugs: [...new Set(copies.map((c) => c.categorySlug).filter((s): s is string => !!s))],
    temCopiaFixa: tem('COPIA_FIXA'),
    search: normalize(`${jogo.name} ${altNames ?? ''}`),
  };
}

export interface FiltrosCatalogo {
  q?: string; jogadores?: number; tempo?: number; idade?: number;
  disponiveis?: boolean; fixos?: boolean;
  categorias?: string[]; tags?: string[]; mecanicas?: string[]; temas?: string[]; designers?: string[]; complexidade?: string[];
  ordem?: string;
}

const cruza = (pedidos: string[] | undefined, valores: string[]) =>
  !pedidos?.length || pedidos.some((p) => valores.includes(p));

export function filtrar(jogos: JogoCatalogo[], f: FiltrosCatalogo): JogoCatalogo[] {
  const termos = f.q ? normalize(f.q).split(/\s+/).filter(Boolean) : [];
  const lista = jogos.filter((j) =>
    termos.every((t) => j.search.includes(t))
    && (!f.jogadores || (j.minPlayers !== null && j.minPlayers <= f.jogadores && (j.maxPlayers ?? j.minPlayers) >= f.jogadores))
    && (!f.tempo || (j.playTime !== null && j.playTime <= f.tempo))
    && (!f.idade || (j.minAge !== null && j.minAge <= f.idade))
    && (!f.disponiveis || j.situacao === 'DISPONIVEL')
    && (!f.fixos || j.temCopiaFixa)
    && cruza(f.categorias, j.categorySlugs)
    && cruza(f.tags, j.tags)
    && cruza(f.mecanicas, j.mechanics)
    && cruza(f.temas, j.bggCategories)
    && cruza(f.designers, j.designers)
    && cruza(f.complexidade, [faixaComplexidade(j.complexity)?.key ?? '']),
  );
  return lista.sort(comparador(f.ordem));
}

function comparador(ordem?: string): (a: JogoCatalogo, b: JogoCatalogo) => number {
  const nome = (a: JogoCatalogo, b: JogoCatalogo) => a.name.localeCompare(b.name, 'pt-BR', { numeric: true });
  switch (ordem) {
    case 'mais_alugados': return (a, b) => b.rentCount - a.rentCount || nome(a, b);
    case 'novidades': return (a, b) => b.createdAt - a.createdAt || nome(a, b);
    case 'menor_preco': return (a, b) => (a.price ?? Infinity) - (b.price ?? Infinity) || nome(a, b);
    case 'maior_preco': return (a, b) => (b.price ?? -1) - (a.price ?? -1) || nome(a, b);
    case 'melhor_avaliados': return (a, b) => (b.rating ?? -1) - (a.rating ?? -1) || nome(a, b);
    default: return nome;
  }
}

/** Opções de cada filtro, com a quantidade de jogos, da mais comum para a menos. */
export function facetas(jogos: JogoCatalogo[]) {
  const contar = (pick: (j: JogoCatalogo) => string[]) => {
    const total = new Map<string, number>();
    for (const jogo of jogos) for (const v of pick(jogo)) total.set(v, (total.get(v) ?? 0) + 1);
    return [...total].map(([value, count]) => ({ value, count })).sort((a, b) => b.count - a.count || a.value.localeCompare(b.value, 'pt-BR'));
  };
  return {
    tags: contar((j) => j.tags),
    mecanicas: contar((j) => j.mechanics),
    temas: contar((j) => j.bggCategories),
    designers: contar((j) => j.designers),
  };
}

export interface RespostasSugestao {
  jogadores: number; tempo?: number; idade?: number; complexidade?: string; clima?: string; disponiveis?: boolean;
}

/** "Clima" da mesa → tags do acervo que combinam. */
export const CLIMAS: Record<string, string[]> = {
  festa: ['Bom para festas', 'Diálogos', 'Dicas e Adivinhação', 'Blefe'],
  cooperativo: ['Cooperativo', 'Investigação'],
  estrategia: ['Estratégia Leve', 'Estratégia Média', 'Estratégia Pesada'],
  familia: ['Bom para crianças', 'Para quem está começando', 'Clássicos'],
  treta: ['Treta!', 'Blefe', 'Teste sua sorte!'],
};

/** Jogadores, idade e tempo eliminam; o resto só pontua, para sempre haver sugestão. */
export function sugerir(jogos: JogoCatalogo[], r: RespostasSugestao, limite = 8): JogoCatalogo[] {
  const ordemFaixas = FAIXAS_COMPLEXIDADE.map((f) => f.key as string);
  const desejadas = CLIMAS[r.clima ?? ''] ?? [];
  return filtrar(jogos, { jogadores: r.jogadores, idade: r.idade, tempo: r.tempo, disponiveis: r.disponiveis })
    .map((jogo) => {
      let pontos = (jogo.rating ?? 5) / 2;
      pontos += 3 * Math.min(2, jogo.tags.filter((t) => desejadas.includes(t)).length);
      if (r.jogadores <= 2 && jogo.tags.includes('Bom para 2 jogadores')) pontos += 2;
      const faixa = faixaComplexidade(jogo.complexity);
      if (r.complexidade && faixa) pontos -= 2 * Math.abs(ordemFaixas.indexOf(faixa.key) - ordemFaixas.indexOf(r.complexidade));
      if (jogo.situacao === 'DISPONIVEL') pontos += 1;
      return { jogo, pontos };
    })
    .sort((a, b) => b.pontos - a.pontos)
    .slice(0, limite)
    .map((x) => x.jogo);
}
