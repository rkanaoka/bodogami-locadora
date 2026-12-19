/**
 * Datas de aluguel são dias corridos, sem hora. No banco são DATE e aqui são
 * sempre meia-noite UTC; "hoje" segue o calendário de São Paulo.
 */
const DAY = 86_400_000;

export function today(now = new Date()): Date {
  return parseDay(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(now));
}

export function parseDay(iso: string): Date {
  return new Date(`${iso.slice(0, 10)}T00:00:00.000Z`);
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY);
}

export function diffDays(a: Date, b: Date): number {
  return Math.round((a.getTime() - b.getTime()) / DAY);
}

export function isoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}
