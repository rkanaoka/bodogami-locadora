import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { CopyStatus, Prisma, RentalStatus } from '@prisma/client';
import { PrismaService } from '@/shared/infrastructure/database/prisma.service';
import { addDays, isoDay, parseDay, today } from '@/shared/domain/dates';
import { toCsv } from '@/shared/domain/text';
import { CatalogoService } from '@/modules/catalogo/application/use-cases/catalogo.service';
import { LojaService } from '@/modules/loja/application/use-cases/loja.service';
import { prazoEmDias } from '@/modules/loja/domain/loja-settings';
import { PlanosService } from '@/modules/planos/application/use-cases/planos.service';

export const TABS_ALUGUEL = ['TODOS', 'HOJE', 'AMANHA', 'ALUGADO', 'ATRASADO', 'EM_NEGOCIACAO', 'DEVOLVIDO'] as const;
export type TabAluguel = typeof TABS_ALUGUEL[number];

export function whereAluguel(tab: TabAluguel = 'TODOS'): Prisma.RentalWhereInput {
  const hoje = today();
  switch (tab) {
    case 'HOJE': return { status: 'ATIVO', dueAt: hoje };
    case 'AMANHA': return { status: 'ATIVO', dueAt: addDays(hoje, 1) };
    case 'ALUGADO': return { status: 'ATIVO', dueAt: { gte: hoje } };
    case 'ATRASADO': return { status: 'ATIVO', dueAt: { lt: hoje } };
    case 'EM_NEGOCIACAO': return { status: 'EM_NEGOCIACAO' };
    case 'DEVOLVIDO': return { status: 'DEVOLVIDO' };
    default: return {};
  }
}

@Injectable()
export class AlugueisService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly loja: LojaService,
    private readonly planos: PlanosService,
    private readonly catalogo: CatalogoService,
  ) {}

  private where(f: { tab?: TabAluguel; q?: string; customerId?: string }): Prisma.RentalWhereInput {
    const contains = { contains: f.q ?? '', mode: 'insensitive' as const };
    return {
      AND: [
        whereAluguel(f.tab),
        f.customerId ? { customerId: f.customerId } : {},
        f.q ? { OR: [{ customer: { name: contains } }, { copy: { boardgame: { name: contains } } }, { notes: contains }] } : {},
      ],
    };
  }

  async listar(f: { tab?: TabAluguel; q?: string; customerId?: string; page: number; perPage: number; sort?: string; dir?: 'asc' | 'desc' }) {
    const where = this.where(f);
    const dir = f.dir ?? 'desc';
    const orderBy: Prisma.RentalOrderByWithRelationInput[] =
      f.sort === 'jogo' ? [{ copy: { boardgame: { name: dir } } }]
      : f.sort === 'cliente' ? [{ customer: { name: dir } }]
      : f.sort === 'previsao' ? [{ dueAt: dir }]
      : f.sort === 'devolvido' ? [{ returnedAt: { sort: dir, nulls: 'last' } }]
      : [{ rentedAt: dir }];
    const [total, items] = await Promise.all([
      this.prisma.rental.count({ where }),
      this.prisma.rental.findMany({
        where, orderBy: [...orderBy, { createdAt: 'desc' }], skip: (f.page - 1) * f.perPage, take: f.perPage,
        include: {
          copy: { select: { id: true, number: true, status: true, boardgame: { select: { id: true, name: true, slug: true } } } },
          customer: { select: { id: true, name: true, phone: true, email: true } },
        },
      }),
    ]);
    return { total, page: f.page, pages: Math.max(1, Math.ceil(total / f.perPage)), items, hoje: isoDay(today()) };
  }

  async contagens() {
    const totais = await Promise.all(TABS_ALUGUEL.map((t) => this.prisma.rental.count({ where: whereAluguel(t) })));
    return Object.fromEntries(TABS_ALUGUEL.map((t, i) => [t, totais[i]]));
  }

  /** Aluguel lançado no balcão. */
  async criar(input: { customerId: string; copyIds: string[]; days?: number; usarPlano?: boolean; notes?: string }) {
    const copyIds = [...new Set(input.copyIds)];
    const loja = await this.loja.get();
    const days = input.days ?? (input.usarPlano ? loja.diasPlano : prazoEmDias(loja, copyIds.length));

    const result = await this.prisma.$transaction(async (tx) => {
      // Trava o cliente: dois lançamentos ao mesmo tempo não passam do limite do plano.
      const customer = await tx.$queryRaw<unknown[]>`SELECT id FROM customers WHERE id = ${input.customerId}::uuid FOR UPDATE`;
      if (!customer.length) throw new NotFoundException('Cliente não encontrado.');

      if (input.usarPlano) {
        const plano = await this.planos.situacao(input.customerId, tx);
        if (!plano) throw new BadRequestException('Este cliente não tem assinatura ativa.');
        if (plano.emUso + copyIds.length > plano.maxGames) {
          throw new ConflictException(`O plano ${plano.nome} permite ${plano.maxGames} jogo(s) por vez e o cliente já está com ${plano.emUso}.`);
        }
      }

      const copies = await tx.copy.findMany({ where: { id: { in: copyIds } }, include: { priceCategory: true } });
      const { count } = await tx.copy.updateMany({ where: { id: { in: copyIds }, status: 'DISPONIVEL', active: true }, data: { status: 'ALUGADO' } });
      if (count !== copyIds.length) throw new ConflictException('Uma das cópias não está mais disponível.');

      const hoje = today();
      return tx.rental.createMany({
        data: copies.map((c) => ({
          copyId: c.id, customerId: input.customerId, rentedAt: hoje, dueAt: addDays(hoje, days),
          price: input.usarPlano ? 0 : c.priceCategory?.price ?? 0, viaPlan: !!input.usarPlano, notes: input.notes?.trim() || null,
        })),
      });
    });
    this.catalogo.invalidate();
    return result;
  }

  /** `destino`: para onde a cópia vai depois da devolução (estante, quarentena ou conserto). */
  async devolver(ids: string[], destino: CopyStatus = 'DISPONIVEL') {
    const total = await this.prisma.$transaction(async (tx) => {
      const abertos = await tx.rental.findMany({ where: { id: { in: ids }, status: { not: 'DEVOLVIDO' } }, select: { id: true, copyId: true } });
      const { count } = await tx.rental.updateMany({
        where: { id: { in: abertos.map((r) => r.id) }, status: { not: 'DEVOLVIDO' } }, data: { status: 'DEVOLVIDO', returnedAt: today() },
      });
      if (count !== abertos.length) throw new ConflictException('Um dos aluguéis acabou de ser devolvido. Atualize a página.');
      await tx.copy.updateMany({ where: { id: { in: abertos.map((r) => r.copyId) }, status: { in: ['ALUGADO', 'EXTRAVIADO'] } }, data: { status: destino } });
      return count;
    });
    if (!total) throw new ConflictException('Estes aluguéis já foram devolvidos.');
    this.catalogo.invalidate();
    return { devolvidos: total };
  }

  /** Renova a partir da previsão atual ou de hoje, o que for mais tarde. */
  async renovar(id: string, days: number) {
    const r = await this.prisma.rental.findUnique({ where: { id } });
    if (!r) throw new NotFoundException('Aluguel não encontrado.');
    if (r.status === 'DEVOLVIDO') throw new ConflictException('Este aluguel já foi devolvido.');
    const base = r.dueAt > today() ? r.dueAt : today();
    return this.prisma.rental.update({ where: { id }, data: { dueAt: addDays(base, days), status: 'ATIVO' } });
  }

  async editar(id: string, input: { notes?: string | null; dueAt?: string; status?: RentalStatus }) {
    const { count } = await this.prisma.rental.updateMany({
      where: { id, ...(input.dueAt || input.status ? { status: { not: 'DEVOLVIDO' } } : {}) },
      data: { notes: input.notes, status: input.status, dueAt: input.dueAt ? parseDay(input.dueAt) : undefined },
    });
    if (!count) throw new ConflictException('Aluguel não encontrado ou já devolvido.');
    return this.prisma.rental.findUnique({ where: { id } });
  }

  async exportar(f: { tab?: TabAluguel; q?: string }) {
    const rows = await this.prisma.rental.findMany({
      where: this.where(f), orderBy: { rentedAt: 'desc' },
      include: { customer: true, copy: { include: { boardgame: { select: { name: true } } } } },
    });
    return toCsv(
      ['Jogo', 'Cópia', 'Cliente', 'Telefone', 'E-mail', 'Status', 'Alugado em', 'Previsão', 'Devolvido em', 'Valor', 'Plano', 'Anotações'],
      rows.map((r) => [r.copy.boardgame.name, r.copy.number, r.customer.name, r.customer.phone, r.customer.email, r.status,
        isoDay(r.rentedAt), isoDay(r.dueAt), r.returnedAt ? isoDay(r.returnedAt) : null, Number(r.price).toFixed(2).replace('.', ','), r.viaPlan ? 'Sim' : 'Não', r.notes]),
    );
  }
}
