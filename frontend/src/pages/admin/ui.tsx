import { createContext, FormEvent, ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Icon, IconName } from '@/components/Icon';
import { get, Pagina } from '@/services/api';
import { useDebounced, useFetch } from '@/services/hooks';

// ── Avisos ───────────────────────────────────────────────────────────────────
type Toast = { id: number; texto: string; erro: boolean };
const ToastCtx = createContext<(texto: string, erro?: boolean) => void>(() => {});
export function ToastProvider({ children }: { children: ReactNode }) {
  const [lista, setLista] = useState<Toast[]>([]);
  const avisar = useCallback((texto: string, erro = false) => {
    const id = Date.now() + Math.random();
    setLista((l) => [...l, { id, texto, erro }]);
    setTimeout(() => setLista((l) => l.filter((t) => t.id !== id)), erro ? 7000 : 3500);
  }, []);
  // popover: fica acima do <dialog> modal, que ocupa a camada superior do navegador.
  const caixa = useRef<HTMLDivElement>(null);
  useEffect(() => { const el = caixa.current; if (!el?.showPopover) return; if (el.matches(':popover-open')) el.hidePopover(); if (lista.length) el.showPopover(); }, [lista]);
  return <ToastCtx.Provider value={avisar}>{children}<div ref={caixa} {...{ popover: 'manual' }} className="toasts" role="status">{lista.map((t) => <p key={t.id} className={t.erro ? 'is-erro' : ''}>{t.texto}</p>)}</div></ToastCtx.Provider>;
}

/** Executa uma ação da API avisando o resultado. Devolve true se deu certo. */
export function useAcao() {
  const avisar = useContext(ToastCtx);
  const [ocupado, setOcupado] = useState(false);
  const rodar = useCallback(async (fn: () => Promise<unknown>, ok?: string) => {
    setOcupado(true);
    try { await fn(); if (ok) avisar(ok); return true; }
    catch (e) { avisar((e as Error).message, true); return false; }
    finally { setOcupado(false); }
  }, [avisar]);
  return { rodar, ocupado };
}

// ── Lista com filtros na URL ─────────────────────────────────────────────────
export function useLista<T>(url: string, padrao: Record<string, string> = {}, aba = 'tab') {
  const [params, setParams] = useSearchParams();
  const [texto, setTexto] = useState(params.get('q') ?? '');
  const q = useDebounced(texto.trim());
  const filtros: Record<string, string> = { ...padrao, ...Object.fromEntries(params) };
  if (q) filtros.q = q; else delete filtros.q;
  // `id` e `novo` só abrem janelas na tela; não vão para a API.
  const consulta = Object.fromEntries(Object.entries(filtros).filter(([k, v]) => v && k !== 'id' && k !== 'novo'));
  const lista = useFetch(() => get<Pagina<T>>(url, consulta), [JSON.stringify(consulta)]);
  const definir = useCallback((novos: Record<string, string>) => setParams((atual) => {
    const p = new URLSearchParams(atual);
    if (!('page' in novos)) p.delete('page');
    Object.entries(novos).forEach(([k, v]) => (v ? p.set(k, v) : p.delete(k)));
    return p;
  }, { replace: true }), [setParams]);
  useEffect(() => { if (q !== (params.get('q') ?? '')) definir({ q }); }, [q]);
  const ordenar = (campo: string) => definir({ sort: campo, dir: filtros.sort === campo && filtros.dir === 'asc' ? 'desc' : 'asc' });
  return { ...lista, filtros, consulta, definir, ordenar, texto, setTexto, aba: filtros[aba] ?? '' };
}
type ListaState = ReturnType<typeof useLista<any>>;

export function Busca({ lista, placeholder }: { lista: ListaState; placeholder: string }) {
  return <label className="busca-adm"><Icon name="search" size={16} /><input type="search" value={lista.texto} maxLength={100} onChange={(e) => lista.setTexto(e.target.value)} placeholder={placeholder} aria-label={placeholder} /></label>;
}

export function Abas({ itens, atual, contagens, onChange }: { itens: [string, string][]; atual: string; contagens?: Record<string, number> | null; onChange: (v: string) => void }) {
  return <div className="abas" role="tablist">{itens.map(([v, l]) => <button key={v} role="tab" aria-selected={atual === v} onClick={() => onChange(v)}>{l}{contagens?.[v] !== undefined && <span>{contagens[v]}</span>}</button>)}</div>;
}

export interface Coluna<T> { titulo: string; campo?: string; celula: (item: T) => ReactNode; classe?: string }
export function Tabela<T extends { id: string }>({ lista, colunas, vazio, selecao }: {
  lista: ListaState & { data: Pagina<T> | null }; colunas: Coluna<T>[]; vazio: string;
  selecao?: { ids: string[]; mudar: (ids: string[]) => void; pode?: (item: T) => boolean };
}) {
  const { data, error, loading, filtros } = lista;
  const marcaveis = data?.items.filter((i) => selecao?.pode?.(i) ?? true).map((i) => i.id) ?? [];
  const todos = marcaveis.length > 0 && marcaveis.every((id) => selecao?.ids.includes(id));
  return (
    <>
      {error && <p className="nota nota--erro">{error.message} <button className="lnk" onClick={lista.reload}>Tentar de novo</button></p>}
      <div className={`tabela${loading && data ? ' is-carregando' : ''}`}>
        <table>
          <thead><tr>
            {selecao && <th className="col-check"><input type="checkbox" aria-label="Selecionar todos" checked={todos} onChange={() => selecao.mudar(todos ? [] : marcaveis)} /></th>}
            {colunas.map((c, i) => <th key={i} className={c.classe} aria-sort={c.campo && filtros.sort === c.campo ? (filtros.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
              {c.campo ? <button onClick={() => lista.ordenar(c.campo!)}>{c.titulo}<i aria-hidden="true">{filtros.sort === c.campo ? (filtros.dir === 'asc' ? '↑' : '↓') : '↕'}</i></button> : c.titulo}</th>)}
          </tr></thead>
          <tbody>
            {data?.items.map((item) => <tr key={item.id}>
              {selecao && <td className="col-check"><input type="checkbox" aria-label="Selecionar" disabled={!marcaveis.includes(item.id)} checked={selecao.ids.includes(item.id)} onChange={() => selecao.mudar(selecao.ids.includes(item.id) ? selecao.ids.filter((x) => x !== item.id) : [...selecao.ids, item.id])} /></td>}
              {colunas.map((c, i) => <td key={i} className={c.classe}>{c.celula(item)}</td>)}
            </tr>)}
            {data && !data.items.length && <tr><td className="tabela__vazio" colSpan={colunas.length + 1}>{vazio}</td></tr>}
            {!data && !error && <tr><td className="tabela__vazio" colSpan={colunas.length + 1}>Carregando…</td></tr>}
          </tbody>
        </table>
      </div>
      {data && data.total > 0 && <div className="paginacao"><span>{data.total.toLocaleString('pt-BR')} no total</span>
        {data.pages > 1 && <div><button className="b b--p" disabled={data.page <= 1} onClick={() => lista.definir({ page: String(data.page - 1) })}>Anterior</button><span>{data.page} de {data.pages}</span><button className="b b--p" disabled={data.page >= data.pages} onClick={() => lista.definir({ page: String(data.page + 1) })}>Próxima</button></div>}</div>}
    </>
  );
}

// ── Janela ───────────────────────────────────────────────────────────────────
export function Modal({ titulo, onClose, children, largo }: { titulo: string; onClose: () => void; children: ReactNode; largo?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close(); }, []);
  return (
    <dialog ref={ref} className={`modal${largo ? ' modal--largo' : ''}`} aria-label={titulo} onCancel={(e) => { if (e.target === ref.current) { e.preventDefault(); onClose(); } }}>
      <header><h2>{titulo}</h2><button type="button" className="ibtn" aria-label="Fechar" onClick={onClose}><Icon name="x" /></button></header>
      <div className="modal__corpo">{children}</div>
    </dialog>
  );
}

export function Formulario({ onSubmit, ocupado, rotulo = 'Salvar', children, extra }: { onSubmit: (f: FormData) => void; ocupado: boolean; rotulo?: string; children: ReactNode; extra?: ReactNode }) {
  return <form className="form" onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); onSubmit(new FormData(e.currentTarget)); }}>{children}<footer>{extra}<button className="b b--forte" disabled={ocupado}>{ocupado ? 'Salvando…' : rotulo}</button></footer></form>;
}

export function Confirmar({ titulo, texto, rotulo, onConfirm, onClose, ocupado }: { titulo: string; texto: ReactNode; rotulo: string; onConfirm: () => void; onClose: () => void; ocupado?: boolean }) {
  return <Modal titulo={titulo} onClose={onClose}><div className="form"><p>{texto}</p><footer><button className="b" onClick={onClose}>Voltar</button><button className="b b--perigo" disabled={ocupado} onClick={onConfirm}>{rotulo}</button></footer></div></Modal>;
}

// ── Escolher da lista buscando ───────────────────────────────────────────────
export function Buscador<T extends { id: string }>({ url, params, rotulo, placeholder, render, onPick, excluir = [] }: {
  url: string; params?: Record<string, string>; rotulo: string; placeholder: string; render: (i: T) => ReactNode; onPick: (i: T) => void; excluir?: string[];
}) {
  const [texto, setTexto] = useState('');
  const q = useDebounced(texto.trim(), 250);
  const { data } = useFetch(() => (q.length < 2 ? Promise.resolve(null) : get<Pagina<T>>(url, { ...params, q, perPage: 12 })), [q]);
  const itens = data?.items.filter((i) => !excluir.includes(i.id));
  return (
    <div className="buscador">
      <label className="c">{rotulo}<input type="search" value={texto} placeholder={placeholder} autoComplete="off" onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (itens?.[0]) { onPick(itens[0]); setTexto(''); } } }} /></label>
      {q.length >= 2 && itens && <ul>{itens.map((i) => <li key={i.id}><button type="button" onClick={() => { onPick(i); setTexto(''); }}>{render(i)}</button></li>)}{!itens.length && <li className="fraco">Nada encontrado.</li>}</ul>}
    </div>
  );
}

// ── Pequenos ─────────────────────────────────────────────────────────────────
export const Selo = ({ tom, children }: { tom: 'verde' | 'azul' | 'ambar' | 'vermelho' | 'cinza'; children: ReactNode }) => <span className={`selo selo--${tom}`}>{children}</span>;
export const BotaoIcone = ({ icone, rotulo, onClick, href }: { icone: IconName; rotulo: string; onClick?: () => void; href?: string }) =>
  href ? <a className="ibtn ibtn--p" href={href} title={rotulo} aria-label={rotulo}><Icon name={icone} size={16} /></a> : <button type="button" className="ibtn ibtn--p" title={rotulo} aria-label={rotulo} onClick={onClick}><Icon name={icone} size={16} /></button>;

export const STATUS_COPIA: Record<string, [string, 'verde' | 'azul' | 'ambar' | 'vermelho' | 'cinza']> = {
  DISPONIVEL: ['Disponível', 'verde'], ALUGADO: ['Alugado', 'azul'], RESERVADO: ['Reservado', 'ambar'], COPIA_FIXA: ['Cópia fixa', 'cinza'],
  QUARENTENA: ['Quarentena', 'ambar'], INDISPONIVEL: ['Indisponível', 'cinza'], EXTRAVIADO: ['Extraviado', 'vermelho'], MANUTENCAO: ['Manutenção', 'ambar'],
};
export const StatusCopia = ({ s }: { s: string }) => <Selo tom={STATUS_COPIA[s][1]}>{STATUS_COPIA[s][0]}</Selo>;
/** Status que a equipe pode escolher; alugado e reservado vêm dos aluguéis e pedidos. */
export const STATUS_MANUAIS = ['DISPONIVEL', 'COPIA_FIXA', 'QUARENTENA', 'INDISPONIVEL', 'EXTRAVIADO', 'MANUTENCAO'];

export const txt = (f: FormData, k: string) => String(f.get(k) ?? '').trim();
export const num = (f: FormData, k: string) => { const v = txt(f, k).replace(',', '.'); return v === '' ? null : Number(v); };
export const itens = (f: FormData, k: string) => [...new Set(txt(f, k).split(/[\n,]/).map((s) => s.trim()).filter(Boolean))];
