import { PrismaClient } from '@prisma/client';

/** Planos do site atual. Só cria os que não existem. As categorias de preço vêm do import-acervo. */
const PLANOS = [
  { name: 'Andarilho', price: 80, maxGames: 1, features: ['Alugue até 1 jogo por vez', 'Trocas ilimitadas do jogo alugado', 'Jogue na Bodogami sem pagar o Couvert Lúdico'] },
  { name: 'Samurai', price: 120, maxGames: 2, features: ['Alugue até 2 jogos por vez', 'Trocas ilimitadas dos 2 jogos alugados', 'Jogue na Bodogami sem pagar o Couvert Lúdico'] },
  { name: 'Shogun', price: 140, maxGames: 3, features: ['Alugue até 3 jogos por vez', 'Trocas ilimitadas dos 3 jogos alugados', 'Jogue na Bodogami sem pagar o Couvert Lúdico'] },
];

async function main() {
  const prisma = new PrismaClient();
  for (const [i, p] of PLANOS.entries()) {
    await prisma.plan.upsert({ where: { name: p.name }, update: {}, create: { ...p, sortOrder: i + 1, tagline: 'Tenha acesso ao acervo durante todo o mês de assinatura.' } });
  }
  await prisma.$disconnect();
  console.log('✓ Planos prontos.');
}

main().catch((e) => { console.error(e); process.exit(1); });
