import { randomBytes } from 'crypto';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { OrderStatus, Prisma } from '@prisma/client';
import { PrismaService } from '@/shared/infrastructure/database/prisma.service';
import { addDays, today } from '@/shared/domain/dates';
import { CatalogoService } from '@/modules/catalogo/application/use-cases/catalogo.service';
import { escolherCopia } from '@/modules/catalogo/domain/catalogo';
import { LojaService } from '@/modules/loja/application/use-cases/loja.service';
import { prazoEmDias } from '@/modules/loja/domain/loja-settings';

const itens = { include: { copy: { include: { boardgame: { select: { id: true, name: true, slug: true, imageUrl: true } } } } } } as const;

@Injectable()
export class PedidosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly loja: LojaService,
    private readonly catalogo: CatalogoService,
  ) {}

  /** Reserva feita no site: separa uma cópia de cada jogo ou não reserva nada. */
  async criar(input: { name: string; email: string; phone: string; notes?: string; gameIds: string[] }) {
    const gameIds = [...new Set(input.gameIds)];
    const loja = await this.loja.get();
    const email = input.email.trim().toLowerCase();
    const contato = { name: input.name.trim(), phone: input.phone.trim() };

    const order = await this.prisma.$transaction(async (tx) => {
      const games = await tx.boardgame.findMany({
        where: { id: { in: gameIds }, active: true },
        include: { copies: { where: { active: true }, include: { priceCategory: true } } },
      });
      if (games.length !== gameIds.length) throw new BadRequestException('Um dos jogos não está mais no acervo.');

      const reservadas: { copyId: string; price: number }[] = [];
      const faltando: string[] = [];
      for (const game of games) {
        let livres = game.copies.map((c) => ({ ...c, price: c.priceCategory ? Number(c.priceCategory.price) : null }));
        let reservada = false;
        for (let copia = escolherCopia(livres); copia && !reservada; copia = escolherCopia(livres)) {
          // Só vale se a cópia ainda estiver livre: dois clientes nunca levam a mesma.
          const { count } = await tx.copy.updateMany({ where: { id: copia.id, status: 'DISPONIVEL', active: true }, data: { status: 'RESERVADO' } });
          if (count) { reservadas.push({ copyId: copia.id, price: copia.price! }); reservada = true; }
          livres = livres.filter((c) => c.id !== copia!.id);
        }
        if (!reservada) faltando.push(game.name);
      }
      if (faltando.length) throw new ConflictException(`Acabou de ficar indisponível: ${faltando.join(', ')}. Remova da sacola para continuar.`);

      // Quem já é cliente mantém o cadastro como está; o contato digitado fica no pedido.
      const customer = await tx.customer.upsert({
        where: { email }, update: {}, create: { ...contato, email, source: 'SITE' },
      });
      return tx.order.create({
        data: {
          token: randomBytes(18).toString('base64url'),
          customerId: customer.id, contactName: contato.name, contactPhone: contato.phone, contactEmail: email,
          notes: input.notes?.trim() || null,
          days: prazoEmDias(loja, gameIds.length),
          total: reservadas.reduce((sum, i) => sum + i.price, 0),
          items: { create: reservadas },
        },
      });
    });
    this.catalogo.invalidate();
    return { token: order.token, code: order.code };
  }

  /** Página de acompanhamento: só o necessário, sem telefone nem e-mail. */
  async acompanhar(token: string) {
    const o = await this.prisma.order.findUnique({ where: { token }, include: { items: itens } });
    if (!o) throw new NotFoundException('Pedido não encontrado.');
    return {
      code: o.code, status: o.status, days: o.days, total: o.total, createdAt: o.createdAt, firstName: o.contactName.split(' ')[0],
      items: o.items.map((i) => ({ name: i.copy.boardgame.name, slug: i.copy.boardgame.slug, imageUrl: i.copy.boardgame.imageUrl, price: i.price })),
    };
  }

  async listar(f: { status?: OrderStatus; q?: string; page: number; perPage: number }) {
    const where: Prisma.OrderWhereInput = { status: f.status };
    if (f.q) {
      const contains = { contains: f.q, mode: 'insensitive' as const };
      where.OR = [{ contactName: contains }, { contactEmail: contains }, { contactPhone: contains }, { items: { some: { copy: { boardgame: { name: contains } } } } }];
      if (/^#?\d{1,9}$/.test(f.q)) where.OR.push({ code: Number(f.q.replace('#', '')) });
    }
    const [total, items, grupos] = await Promise.all([
      this.prisma.order.count({ where }),
      this.prisma.order.findMany({
        where, orderBy: { createdAt: 'desc' }, skip: (f.page - 1) * f.perPage, take: f.perPage,
        include: { items: itens, customer: { select: { id: true, name: true, termSignedAt: true } } },
      }),
      this.prisma.order.groupBy({ by: ['status'], _count: { _all: true } }),
    ]);
    const counts = Object.fromEntries(Object.keys(OrderStatus).map((s) => [s, grupos.find((g) => g.status === s)?._count._all ?? 0]));
    return { total, page: f.page, pages: Math.max(1, Math.ceil(total / f.perPage)), items, counts };
  }

  private async mudar(tx: Prisma.TransactionClient, id: string, de: OrderStatus[], para: OrderStatus) {
    const { count } = await tx.order.updateMany({ where: { id, status: { in: de } }, data: { status: para } });
    if (!count) throw new ConflictException('Este pedido já mudou de situação. Atualize a página.');
    return tx.order.findUniqueOrThrow({ where: { id }, include: { items: true } });
  }

  confirmar(id: string) {
    return this.prisma.$transaction((tx) => this.mudar(tx, id, ['PENDENTE'], 'CONFIRMADO'));
  }

  async cancelar(id: string) {
    const order = await this.prisma.$transaction(async (tx) => {
      const o = await this.mudar(tx, id, ['PENDENTE', 'CONFIRMADO'], 'CANCELADO');
      await tx.copy.updateMany({ where: { id: { in: o.items.map((i) => i.copyId) }, status: 'RESERVADO' }, data: { status: 'DISPONIVEL' } });
      return o;
    });
    this.catalogo.invalidate();
    return order;
  }

  /** Cliente retirou os jogos: o pedido vira aluguéis, com o prazo contando de hoje. */
  async retirar(id: string) {
    const order = await this.prisma.$transaction(async (tx) => {
      const o = await this.mudar(tx, id, ['PENDENTE', 'CONFIRMADO'], 'RETIRADO');
      const copyIds = o.items.map((i) => i.copyId);
      const { count } = await tx.copy.updateMany({ where: { id: { in: copyIds }, status: 'RESERVADO' }, data: { status: 'ALUGADO' } });
      if (count !== copyIds.length) throw new ConflictException('Uma das cópias não está mais reservada para este pedido.');
      const hoje = today();
      await tx.rental.createMany({
        data: o.items.map((i) => ({ copyId: i.copyId, customerId: o.customerId, orderId: o.id, rentedAt: hoje, dueAt: addDays(hoje, o.days), price: i.price })),
      });
      return o;
    });
    this.catalogo.invalidate();
    return order;
  }
}
