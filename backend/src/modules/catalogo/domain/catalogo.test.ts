import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CopiaResumo, escolherCopia, filtrar, JogoResumo, resumirJogo, sugerir } from './catalogo';

const copia = (status: CopiaResumo['status'], price: number | null = 20): CopiaResumo =>
  ({ id: `${status}-${price}`, status, price, categorySlug: 'gennin-2', categoryName: 'Gennin (2)' });
const jogo = (over: Partial<JogoResumo>): JogoResumo => ({
  id: over.name ?? 'x', slug: 'x', name: 'X', altNames: null, imageUrl: null, minPlayers: 2, maxPlayers: 4, playTime: 30, minAge: 8,
  complexity: 1.5, rating: 7, designers: [], mechanics: [], bggCategories: [], tags: [], featured: false, createdAt: new Date(0), rentCount: 0,
  copies: [copia('DISPONIVEL')], ...over,
});

test('uma cópia livre basta para o jogo estar disponível', () => {
  assert.equal(resumirJogo(jogo({ copies: [copia('ALUGADO'), copia('COPIA_FIXA', null), copia('DISPONIVEL')] })).situacao, 'DISPONIVEL');
  assert.equal(resumirJogo(jogo({ copies: [copia('ALUGADO'), copia('COPIA_FIXA', null)] })).situacao, 'ALUGADO');
  assert.equal(resumirJogo(jogo({ copies: [copia('COPIA_FIXA', null)] })).situacao, 'COPIA_FIXA');
  assert.equal(resumirJogo(jogo({ copies: [copia('MANUTENCAO')] })).situacao, 'INDISPONIVEL');
});

test('cópia sem preço nunca é alugada; entre as livres, vai a mais barata', () => {
  assert.equal(escolherCopia([copia('DISPONIVEL', null)]), null);
  assert.equal(escolherCopia([copia('DISPONIVEL', 40), copia('DISPONIVEL', 20), copia('ALUGADO', 10)])?.price, 20);
});

test('busca ignora acento e acha nome alternativo', () => {
  const lista = [resumirJogo(jogo({ name: 'Código Secreto', altNames: 'Codenames' })), resumirJogo(jogo({ name: 'Azul' }))];
  assert.deepEqual(filtrar(lista, { q: 'codigo' }).map((j) => j.name), ['Código Secreto']);
  assert.deepEqual(filtrar(lista, { q: 'CODENAMES' }).map((j) => j.name), ['Código Secreto']);
});

test('filtros de jogadores e complexidade; preço nulo vai para o fim', () => {
  const lista = [jogo({ name: 'A', copies: [copia('COPIA_FIXA', null)] }), jogo({ name: 'B', maxPlayers: 8, complexity: 4 }), jogo({ name: 'C' })].map(resumirJogo);
  assert.deepEqual(filtrar(lista, { jogadores: 7 }).map((j) => j.name), ['B']);
  assert.deepEqual(filtrar(lista, { complexidade: ['pesado'] }).map((j) => j.name), ['B']);
  assert.equal(filtrar(lista, { ordem: 'menor_preco' }).at(-1)?.name, 'A');
});

test('sugestão respeita jogadores e prioriza o clima', () => {
  const lista = [jogo({ name: 'Duelo', maxPlayers: 2 }), jogo({ name: 'Festa', tags: ['Bom para festas'], maxPlayers: 10 }), jogo({ name: 'Outro', maxPlayers: 10 })].map(resumirJogo);
  assert.deepEqual(sugerir(lista, { jogadores: 6, clima: 'festa' }).map((j) => j.name), ['Festa', 'Outro']);
});
