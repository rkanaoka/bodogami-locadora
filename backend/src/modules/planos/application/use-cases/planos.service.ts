import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '@/shared/infrastructure/database/prisma.service';
import { parseDay, today } from '@/shared/domain/dates';

export const assinaturaAtiva = (): Prisma.SubscriptionWhereInput => ({ canceledAt: null, startsAt: { lte: today() }, endsAt: { gte: today() } });

@Injectable()
export class PlanosService {
  constructor(private readonly prisma: PrismaService) {}

  publicos() {
    return this.prisma.plan.findMany({ where: { active: true }, orderBy: [{ sortOrder: 'asc' }, { price: 'asc' }] });
  }

  listar() {
    return this.prisma.plan.findMany({
      orderBy: [{ sortOrder: 'asc' }, { price: 'asc' }],
      include: { _count: { select: { subscriptions: { where: assinaturaAtiva() } } } },
    });
  }

  async salvar(id: string | null, data: { name: string; tagline?: string | null; price: number; maxGames: number; features: string[]; sortOrder?: number; active?: boolean }) {
    const repetido = await this.prisma.plan.findFirst({ where: { name: data.name, ...(id ? { id: { not: id } } : {}) } });
    if (repetido) throw new ConflictException('Já existe um plano com este nome.');
    return id ? this.prisma.plan.update({ where: { id }, data }) : this.prisma.plan.create({ data });
  }

  async assinaturas(f: { tab?: string; q?: string; page: number; perPage: number }) {
    const tab: Prisma.SubscriptionWhereInput =
      f.tab === 'TODAS' ? {}
      : f.tab === 'ENCERRADAS' ? { OR: [{ canceledAt: { not: null } }, { endsAt: { lt: today() } }] }
      : assinaturaAtiva();
    const where: Prisma.SubscriptionWhereInput = { AND: [tab, f.q ? { customer: { name: { contains: f.q, mode: 'insensitive' } } } : {}] };
    const [total, items] = await Promise.all([
      this.prisma.subscription.count({ where }),
      this.prisma.subscription.findMany({
        where, orderBy: { endsAt: 'asc' }, skip: (f.page - 1) * f.perPage, take: f.perPage,
        include: {
          plan: true,
          customer: { select: { id: true, name: true, phone: true, _count: { select: { rentals: { where: { viaPlan: true, status: { not: 'DEVOLVIDO' } } } } } } },
        },
      }),
    ]);
    return { total, page: f.page, pages: Math.max(1, Math.ceil(total / f.perPage)), items };
  }

  async assinar(input: { customerId: string; planId: string; startsAt: string; endsAt: string; notes?: string }) {
    const startsAt = parseDay(input.startsAt);
    const endsAt = parseDay(input.endsAt);
    if (endsAt <= startsAt) throw new ConflictException('O fim da assinatura deve ser depois do início.');
    return this.prisma.$transaction(async (tx) => {
      const customer = await tx.$queryRaw<unknown[]>`SELECT id FROM customers WHERE id = ${input.customerId}::uuid FOR UPDATE`;
      if (!customer.length) throw new NotFoundException('Cliente não encontrado.');
      const conflito = await tx.subscription.findFirst({
        where: { customerId: input.customerId, canceledAt: null, startsAt: { lte: endsAt }, endsAt: { gte: startsAt } },
      });
      if (conflito) throw new ConflictException('O cliente já tem uma assinatura neste período.');
      return tx.subscription.create({ data: { customerId: input.customerId, planId: input.planId, startsAt, endsAt, notes: input.notes?.trim() || null } });
    });
  }

  async cancelar(id: string) {
    const { count } = await this.prisma.subscription.updateMany({ where: { id, canceledAt: null }, data: { canceledAt: new Date() } });
    if (!count) throw new ConflictException('Assinatura não encontrada ou já cancelada.');
    return { ok: true };
  }

  /** Plano ativo do cliente e quantos jogos do plano estão com ele. */
  async situacao(customerId: string, db: Prisma.TransactionClient = this.prisma) {
    const sub = await db.subscription.findFirst({ where: { customerId, ...assinaturaAtiva() }, include: { plan: true } });
    if (!sub) return null;
    const emUso = await db.rental.count({ where: { customerId, viaPlan: true, status: { not: 'DEVOLVIDO' } } });
    return { nome: sub.plan.name, maxGames: sub.plan.maxGames, emUso, endsAt: sub.endsAt };
  }
}
