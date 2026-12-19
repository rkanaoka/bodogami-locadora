import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, diffDays, isoDay, today } from './dates';
import { slugify, toCsv } from './text';

test('"hoje" segue São Paulo, não UTC', () => {
  assert.equal(isoDay(today(new Date('2026-12-20T01:30:00Z'))), '2026-12-19');
  assert.equal(isoDay(today(new Date('2026-12-20T03:30:00Z'))), '2026-12-20');
});

test('soma de dias atravessa o mês e o ano', () => {
  const d = today(new Date('2026-12-28T15:00:00Z'));
  assert.equal(isoDay(addDays(d, 7)), '2027-01-04');
  assert.equal(diffDays(addDays(d, 7), d), 7);
});

test('CSV escapa separador e neutraliza fórmula', () => {
  assert.equal(toCsv(['a', 'b'], [['=1+1', 'x;"y"']]), '\ufeffa;b\r\n\'=1+1;"x;""y"""');
});

test('slug sem acento', () => assert.equal(slugify('Açaí & Cia!'), 'acai-cia'));
