import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { get, Loja } from '@/services/api';

const LIMITE = 10;

function useIds(key: string) {
  const [ids, setIds] = useState<string[]>(() => {
    try { const v = JSON.parse(localStorage.getItem(key) ?? '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
  });
  useEffect(() => { localStorage.setItem(key, JSON.stringify(ids)); }, [key, ids]);
  return [ids, setIds] as const;
}

function useSite() {
  const [loja, setLoja] = useState<Loja | null>(null);
  const [sacola, setSacola] = useIds('locadora_sacola');
  const [favoritos, setFavoritos] = useIds('locadora_favoritos');
  useEffect(() => { get<Loja>('/public/loja').then(setLoja).catch(() => {}); }, []);
  return {
    loja, sacola, favoritos, limite: LIMITE,
    adicionar: (id: string) => setSacola((s) => (s.includes(id) || s.length >= LIMITE ? s : [...s, id])),
    remover: (id: string) => setSacola((s) => s.filter((x) => x !== id)),
    esvaziar: () => setSacola([]),
    favoritar: (id: string) => setFavoritos((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id].slice(-60))),
  };
}

const Ctx = createContext<ReturnType<typeof useSite> | null>(null);
export function SiteProvider({ children }: { children: ReactNode }) {
  return <Ctx.Provider value={useSite()}>{children}</Ctx.Provider>;
}
export function useLoja() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useLoja deve ser usado dentro de <SiteProvider>');
  return ctx;
}

export const prazo = (loja: Loja, n: number) => (n >= loja.jogosPrazoEstendido ? loja.diasEstendido : loja.diasPadrao);
