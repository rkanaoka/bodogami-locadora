import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '@/shared/infrastructure/database/prisma.service';
import { addDays, isoDay, parseDay, today } from '@/shared/domain/dates';
import { toCsv } from '@/shared/domain/text';
import { assinaturaAtiva, PlanosService } from '@/modules/planos/application/use-cases/planos.service';

export const TABS_CLIENTE = ['TODOS', 'ALUGADOS', 'ATRASADOS', 'SUMIDOS', 'PARARAM'] as const;
export type TabCliente = typeof TABS_CLIENTE[number];

export interface ClienteInput {
  name: string; email?: string | null; phone?: string | null; document?: string | null; birthDate?: string | null;
  address?: string | null; notes?: string | null; termSigned?: boolean;
}

@Injectable()
export class ClientesService {
  constructor(private readonly prisma: PrismaService, private readonly planos: PlanosService) {}

  private tab(tab: TabCliente = 'TODOS'): Prisma.CustomerWhereInput {
    const hoje = today();
    switch (tab) {
      case 'ALUGADOS': return { rentals: { some: { status: { not: 'DEVOLVIDO' } } } };
      case 'ATRASADOS': return { rentals: { some: { status: 'ATIVO', dueAt: { lt: hoje } } } };
      // Assinante que não troca de jogo há 30 dias
      case 'SUMIDOS': return { subscriptions: { some: assinaturaAtiva() }, rentals: { none: { rentedAt: { gte: addDays(hoje, -30) } } } };
      // Já alugou, mas não nos últimos 90 dias
      case 'PARARAM': return { AND: [{ rentals: { some: {} } }, { rentals: { none: { OR: [{ rentedAt: { gte: addDays(hoje, -90) } }, { status: { not: 'DEVOLVIDO' } }] } } }] };
      default: return {};
    }
  }

  private where(f: { tab?: TabCliente; q?: string }): Prisma.CustomerWhereInput {
    const contains = { contains: f.q ?? '', mode: 'insensitive' as const };
    return { AND: [this.tab(f.tab), f.q ? { OR: [{ name: contains }, { email: contains }, { phone: contains }, { document: contains }] } : {}] };
  }

  async listar(f: { tab?: TabCliente; q?: string; sort?: string; page: number; perPage: number }) {
    const where = this.where(f);
    const orderBy: Prisma.CustomerOrderByWithRelationInput[] =
      f.sort === 'nome' ? [{ name: 'asc' }]
      : f.sort === 'alugueis' ? [{ rentals: { _count: 'desc' } }, { name: 'asc' }]
      : [{ createdAt: 'desc' }];
    const [total, rows] = await Promise.all([
      this.prisma.customer.count({ where }),
      this.prisma.customer.findMany({
        where, orderBy, skip: (f.page - 1) * f.perPage, take: f.perPage,
        include: {
          _count: { select: { rentals: true, orders: true } },
          rentals: { orderBy: { rentedAt: 'desc' }, take: 1, select: { rentedAt: true } },
          subscriptions: { where: assinaturaAtiva(), take: 1, select: { plan: { select: { name: true } } } },
        },
      }),
    ]);
    const ids = rows.map((r) => r.id);
    const porCliente = { by: ['customerId'] as ['customerId'], _count: { _all: true as const } };
    const [ativos, noAno] = await Promise.all([
      this.prisma.rental.groupBy({ ...porCliente, where: { customerId: { in: ids }, status: { not: 'DEVOLVIDO' } } }),
      this.prisma.rental.groupBy({ ...porCliente, where: { customerId: { in: ids }, rentedAt: { gte: addDays(today(), -365) } } }),
    ]);
    const de = (lista: typeof ativos, id: string) => lista.find((x) => x.customerId === id)?._count._all ?? 0;
    return {
      total, page: f.page, pages: Math.max(1, Math.ceil(total / f.perPage)),
      items: rows.map(({ rentals, subscriptions, _count, ...c }) => ({
        ...c, lastRental: rentals[0]?.rentedAt ?? null, plan: subscriptions[0]?.plan.name ?? null,
        totalRentals: _count.rentals, totalOrders: _count.orders, activeRentals: de(ativos, c.id), yearRentals: de(noAno, c.id),
      })),
    };
  }

  async contagens() {
    const totais = await Promise.all(TABS_CLIENTE.map((t) => this.prisma.customer.count({ where: this.tab(t) })));
    return Object.fromEntries(TABS_CLIENTE.map((t, i) => [t, totais[i]]));
  }

  async detalhe(id: string) {
    const c = await this.prisma.customer.findUnique({
      where: { id },
      include: {
        rentals: { orderBy: [{ rentedAt: 'desc' }, { createdAt: 'desc' }], take: 30, include: { copy: { select: { number: true, boardgame: { select: { id: true, name: true } } } } } },
        orders: { orderBy: { createdAt: 'desc' }, take: 10, select: { id: true, code: true, status: true, total: true, createdAt: true } },
      },
    });
    if (!c) throw new NotFoundException('Cliente não encontrado.');
    return { ...c, plano: await this.planos.situacao(id) };
  }

  async salvar(id: string | null, { termSigned, birthDate, ...input }: ClienteInput) {
    const email = input.email?.trim().toLowerCase() || null;
    if (email && await this.prisma.customer.findFirst({ where: { email, ...(id ? { id: { not: id } } : {}) } })) {
      throw new ConflictException('Já existe um cliente com este e-mail.');
    }
    const atual = id ? await this.prisma.customer.findUnique({ where: { id } }) : null;
    if (id && !atual) throw new NotFoundException('Cliente não encontrado.');
    const data = {
      ...input, email,
      birthDate: birthDate ? parseDay(birthDate) : null,
      termSignedAt: termSigned ? atual?.termSignedAt ?? new Date() : null,
    };
    return id ? this.prisma.customer.update({ where: { id }, data }) : this.prisma.customer.create({ data });
  }

  async exportar(f: { tab?: TabCliente; q?: string }) {
    const rows = await this.prisma.customer.findMany({ where: this.where(f), orderBy: { name: 'asc' }, include: { _count: { select: { rentals: true } } } });
    return toCsv(
      ['Nome', 'E-mail', 'Telefone', 'Documento', 'Nascimento', 'Endereço', 'Termo', 'Aluguéis', 'Cadastro', 'Anotações'],
      rows.map((c) => [c.name, c.email, c.phone, c.document, c.birthDate ? isoDay(c.birthDate) : null, c.address, c.termSignedAt ? 'Assinado' : 'Pendente', c._count.rentals, isoDay(c.createdAt), c.notes]),
    );
  }
}
