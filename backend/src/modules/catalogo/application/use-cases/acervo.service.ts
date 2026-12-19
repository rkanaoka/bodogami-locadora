import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { CopyStatus, Prisma } from '@prisma/client';
import { PrismaService } from '@/shared/infrastructure/database/prisma.service';
import { addDays, isoDay, today } from '@/shared/domain/dates';
import { slugify, toCsv } from '@/shared/domain/text';
import { CatalogoService } from './catalogo.service';

/** Quem muda estes dois é o fluxo de pedidos e aluguéis, nunca a edição manual. */
const AUTOMATICOS: CopyStatus[] = ['ALUGADO', 'RESERVADO'];
export const DIAS_PARADO = 180;

export interface FiltroCopias { q?: string; tab?: string; categoria?: string; page: number; perPage: number; sort?: string; dir?: 'asc' | 'desc' }

@Injectable()
export class AcervoService {
  constructor(private readonly prisma: PrismaService, private readonly catalogo: CatalogoService) {}

  private tab(tab?: string): Prisma.CopyWhereInput {
    if (tab === 'DESATIVADOS') return { OR: [{ active: false }, { boardgame: { active: false } }] };
    const ativas: Prisma.CopyWhereInput = { active: true, boardgame: { active: true } };
    if (!tab || tab === 'TODOS') return ativas;
    if (tab === 'PARADOS') {
      const corte = addDays(today(), -DIAS_PARADO);
      return { ...ativas, status: 'DISPONIVEL', createdAt: { lt: corte }, rentals: { none: { rentedAt: { gte: corte } } } };
    }
    if (!(tab in CopyStatus)) throw new BadRequestException('Aba inválida.');
    return { ...ativas, status: tab as CopyStatus };
  }

  private where(f: Pick<FiltroCopias, 'q' | 'tab' | 'categoria'>): Prisma.CopyWhereInput {
    const and: Prisma.CopyWhereInput[] = [this.tab(f.tab)];
    if (f.q) {
      const contains = { contains: f.q, mode: 'insensitive' as const };
      and.push({ OR: [{ boardgame: { name: contains } }, { boardgame: { altNames: contains } }, { location: contains }, { notes: contains }] });
    }
    if (f.categoria) and.push({ priceCategoryId: f.categoria });
    return { AND: and };
  }

  async listar(f: FiltroCopias) {
    const where = this.where(f);
    const dir = f.dir ?? 'asc';
    const orderBy: Prisma.CopyOrderByWithRelationInput[] =
      f.sort === 'nome' ? [{ boardgame: { name: dir } }, { number: 'asc' }]
      : f.sort === 'status' ? [{ status: dir }, { boardgame: { name: 'asc' } }]
      : f.sort === 'categoria' ? [{ priceCategory: { sortOrder: dir } }, { boardgame: { name: 'asc' } }]
      : f.sort === 'alugueis' ? [{ rentals: { _count: dir } }, { boardgame: { name: 'asc' } }]
      : [{ createdAt: 'desc' }, { boardgame: { name: 'asc' } }, { number: 'asc' }];
    const [total, items] = await Promise.all([
      this.prisma.copy.count({ where }),
      this.prisma.copy.findMany({
        where, orderBy, skip: (f.page - 1) * f.perPage, take: f.perPage,
        include: {
          boardgame: { select: { id: true, name: true, slug: true, imageUrl: true, active: true } },
          priceCategory: true, _count: { select: { rentals: true } },
        },
      }),
    ]);
    return { total, page: f.page, pages: Math.max(1, Math.ceil(total / f.perPage)), items };
  }

  async contagens() {
    const [porStatus, parados, desativados] = await Promise.all([
      this.prisma.copy.groupBy({ by: ['status'], where: this.tab(), _count: { _all: true } }),
      this.prisma.copy.count({ where: this.tab('PARADOS') }),
      this.prisma.copy.count({ where: this.tab('DESATIVADOS') }),
    ]);
    const counts: Record<string, number> = { TODOS: 0, PARADOS: parados, DESATIVADOS: desativados };
    for (const s of Object.keys(CopyStatus)) counts[s] = 0;
    for (const r of porStatus) { counts[r.status] = r._count._all; counts.TODOS += r._count._all; }
    return counts;
  }

  async detalhe(gameId: string) {
    const game = await this.prisma.boardgame.findUnique({
      where: { id: gameId },
      include: {
        copies: {
          orderBy: { number: 'asc' },
          include: {
            priceCategory: true, _count: { select: { rentals: true } },
            rentals: { orderBy: { rentedAt: 'desc' }, take: 5, include: { customer: { select: { id: true, name: true } } } },
          },
        },
      },
    });
    if (!game) throw new NotFoundException('Jogo não encontrado.');
    return game;
  }

  private async slugLivre(name: string): Promise<string> {
    const base = slugify(name);
    const usados = new Set((await this.prisma.boardgame.findMany({ where: { slug: { startsWith: base } }, select: { slug: true } })).map((g) => g.slug));
    if (!usados.has(base)) return base;
    let n = 2;
    while (usados.has(`${base}-${n}`)) n++;
    return `${base}-${n}`;
  }

  async criarJogo(data: Omit<Prisma.BoardgameCreateInput, 'slug' | 'copies'>, primeira: { priceCategoryId?: string | null; status?: CopyStatus }) {
    const game = await this.prisma.boardgame.create({
      data: {
        ...data, slug: await this.slugLivre(data.name),
        copies: { create: { number: 1, status: this.manual(primeira.status ?? 'DISPONIVEL'), priceCategoryId: primeira.priceCategoryId ?? null } },
      },
    });
    this.catalogo.invalidate();
    return game;
  }

  async editarJogo(id: string, data: Prisma.BoardgameUpdateInput) {
    const game = await this.prisma.boardgame.update({ where: { id }, data });
    this.catalogo.invalidate();
    return game;
  }

  private manual(status: CopyStatus): CopyStatus {
    if (AUTOMATICOS.includes(status)) throw new BadRequestException('Alugado e Reservado são definidos pelos aluguéis e pedidos.');
    return status;
  }

  async criarCopia(boardgameId: string, data: { status?: CopyStatus; priceCategoryId?: string | null; location?: string; notes?: string }) {
    const last = await this.prisma.copy.aggregate({ where: { boardgameId }, _max: { number: true } });
    const copy = await this.prisma.copy.create({
      data: { ...data, status: this.manual(data.status ?? 'DISPONIVEL'), boardgameId, number: (last._max.number ?? 0) + 1 },
    });
    this.catalogo.invalidate();
    return copy;
  }

  async editarCopia(id: string, data: { status?: CopyStatus; priceCategoryId?: string | null; location?: string | null; notes?: string | null; active?: boolean }) {
    const copy = await this.prisma.copy.findUnique({ where: { id } });
    if (!copy) throw new NotFoundException('Cópia não encontrada.');
    const emUso = AUTOMATICOS.includes(copy.status);
    const mudaStatus = data.status !== undefined && data.status !== copy.status;
    if (mudaStatus) {
      this.manual(data.status!);
      // Alugado pode virar extraviado: o aluguel segue aberto, em negociação com o cliente.
      if (emUso && !(copy.status === 'ALUGADO' && data.status === 'EXTRAVIADO')) {
        throw new ConflictException('Esta cópia está em uso. Registre a devolução ou cancele o pedido antes.');
      }
    }
    if (emUso && data.active === false) throw new ConflictException('Não é possível desativar uma cópia alugada ou reservada.');
    // Condicionado ao status lido: se alguém alugou neste meio-tempo, nada é sobrescrito.
    const { count } = await this.prisma.copy.updateMany({ where: { id, status: copy.status }, data });
    if (!count) throw new ConflictException('A cópia mudou de status agora há pouco. Atualize a página.');
    this.catalogo.invalidate();
    return this.prisma.copy.findUnique({ where: { id } });
  }

  async editarEmLote(ids: string[], data: { status?: CopyStatus; priceCategoryId?: string | null; active?: boolean }) {
    if (data.status) this.manual(data.status);
    const { count } = await this.prisma.copy.updateMany({ where: { id: { in: ids }, status: { notIn: AUTOMATICOS } }, data });
    this.catalogo.invalidate();
    return { atualizadas: count, ignoradas: ids.length - count };
  }

  async exportar(f: Pick<FiltroCopias, 'q' | 'tab' | 'categoria'>) {
    const rows = await this.prisma.copy.findMany({
      where: this.where(f), orderBy: [{ boardgame: { name: 'asc' } }, { number: 'asc' }],
      include: { boardgame: true, priceCategory: true, _count: { select: { rentals: true } } },
    });
    return toCsv(
      ['Nome', 'Cópia', 'Status', 'Categoria', 'Preço', 'Localização', 'Aluguéis', 'Anotações', 'Jogadores mín.', 'Jogadores máx.', 'Tempo (min)', 'Idade', 'Cadastro'],
      rows.map((c) => [c.boardgame.name, c.number, c.status, c.priceCategory?.name, c.priceCategory ? Number(c.priceCategory.price).toFixed(2).replace('.', ',') : null,
        c.location, c._count.rentals, c.notes, c.boardgame.minPlayers, c.boardgame.maxPlayers, c.boardgame.playTime, c.boardgame.minAge, isoDay(c.createdAt)]),
    );
  }

  // ── Categorias de preço ────────────────────────────────────────────────────
  categorias() {
    return this.prisma.priceCategory.findMany({ orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }], include: { _count: { select: { copies: true } } } });
  }

  async salvarCategoria(id: string | null, data: { name: string; price: number; sortOrder?: number; active?: boolean }) {
    const repetida = await this.prisma.priceCategory.findFirst({
      where: { OR: [{ name: data.name }, { slug: slugify(data.name) }], ...(id ? { id: { not: id } } : {}) },
    });
    if (repetida) throw new ConflictException('Já existe uma categoria com este nome.');
    const saved = id
      ? await this.prisma.priceCategory.update({ where: { id }, data: { ...data, slug: slugify(data.name) } })
      : await this.prisma.priceCategory.create({ data: { ...data, slug: slugify(data.name) } });
    this.catalogo.invalidate();
    return saved;
  }
}
