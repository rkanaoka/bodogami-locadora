import { Injectable } from '@nestjs/common';
import { PrismaService } from '@/shared/infrastructure/database/prisma.service';
import { addDays, isoDay, today } from '@/shared/domain/dates';
import { whereAluguel } from '@/modules/locacoes/application/use-cases/alugueis.service';

const aluguel = {
  customer: { select: { id: true, name: true, phone: true } },
  copy: { select: { number: true, boardgame: { select: { name: true } } } },
} as const;

@Injectable()
export class RelatoriosService {
  constructor(private readonly prisma: PrismaService) {}

  async dashboard() {
    const hoje = today();
    const recentes = { status: 'ATIVO' as const, dueAt: { lt: hoje, gte: addDays(hoje, -60) } };
    const mesDia = isoDay(hoje).slice(5);
    const [aniversarios, devolucoes, amanha, atrasados, totalAtrasados, atrasadosSemana, pendentes, confirmados, foraDeCasa, alugaveis, pedidos] = await Promise.all([
      this.prisma.$queryRaw<{ id: string; name: string }[]>`SELECT id, name FROM customers WHERE to_char(birth_date, 'MM-DD') = ${mesDia} ORDER BY name`,
      this.prisma.rental.findMany({ where: whereAluguel('HOJE'), include: aluguel, orderBy: { customer: { name: 'asc' } } }),
      this.prisma.rental.count({ where: whereAluguel('AMANHA') }),
      this.prisma.rental.findMany({ where: recentes, include: aluguel, orderBy: { dueAt: 'desc' }, take: 10 }),
      this.prisma.rental.count({ where: recentes }),
      this.prisma.rental.count({ where: { status: 'ATIVO', dueAt: { lt: hoje, gte: addDays(hoje, -7) } } }),
      this.prisma.order.count({ where: { status: 'PENDENTE' } }),
      this.prisma.order.count({ where: { status: 'CONFIRMADO' } }),
      this.prisma.copy.count({ where: { active: true, status: 'ALUGADO' } }),
      this.prisma.copy.count({ where: { active: true, boardgame: { active: true }, status: { in: ['DISPONIVEL', 'ALUGADO', 'RESERVADO'] } } }),
      this.prisma.order.findMany({ where: { status: { in: ['PENDENTE', 'CONFIRMADO'] } }, orderBy: { createdAt: 'asc' }, take: 8, include: { _count: { select: { items: true } } } }),
    ]);
    return {
      hoje: isoDay(hoje), aniversarios, devolucoes, amanha, atrasados, totalAtrasados, atrasadosSemana,
      pedidos: { pendentes, confirmados, lista: pedidos.map((p) => ({ id: p.id, code: p.code, name: p.contactName, status: p.status, total: p.total, jogos: p._count.items, createdAt: p.createdAt })) },
      ocupacao: { alugados: foraDeCasa, total: alugaveis },
    };
  }

  async estatisticas() {
    const hoje = today();
    const inicio = new Date(Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth() - 11, 1));
    const [porMes, jogos, clientes, categorias] = await Promise.all([
      this.prisma.$queryRaw<{ mes: string; alugueis: number; receita: number }[]>`
        SELECT to_char(rented_at, 'YYYY-MM') AS mes, count(*)::int AS alugueis, sum(price)::float AS receita
        FROM rentals WHERE rented_at >= ${inicio} GROUP BY 1`,
      this.prisma.$queryRaw<{ id: string; name: string; alugueis: number }[]>`
        SELECT b.id, b.name, count(*)::int AS alugueis FROM rentals r JOIN copies c ON c.id = r.copy_id JOIN boardgames b ON b.id = c.boardgame_id
        WHERE r.rented_at >= ${inicio} GROUP BY b.id ORDER BY alugueis DESC, b.name LIMIT 10`,
      this.prisma.$queryRaw<{ id: string; name: string; alugueis: number }[]>`
        SELECT u.id, u.name, count(*)::int AS alugueis FROM rentals r JOIN customers u ON u.id = r.customer_id
        WHERE r.rented_at >= ${inicio} GROUP BY u.id ORDER BY alugueis DESC, u.name LIMIT 10`,
      this.prisma.$queryRaw<{ id: string; name: string; alugueis: number }[]>`
        SELECT p.id, p.name, count(*)::int AS alugueis FROM rentals r JOIN copies c ON c.id = r.copy_id JOIN price_categories p ON p.id = c.price_category_id
        WHERE r.rented_at >= ${inicio} GROUP BY p.id ORDER BY p.sort_order`,
    ]);
    const meses = Array.from({ length: 12 }, (_, i) => isoDay(new Date(Date.UTC(inicio.getUTCFullYear(), inicio.getUTCMonth() + i, 1))).slice(0, 7));
    return {
      meses: meses.map((mes) => porMes.find((m) => m.mes === mes) ?? { mes, alugueis: 0, receita: 0 }),
      jogos, clientes, categorias,
    };
  }
}
