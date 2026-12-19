import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import GameCard from '@/components/GameCard';
import { Icon } from '@/components/Icon';
import { Filtros, get, Jogo, Opcao, Pagina } from '@/services/api';
import { brl, plural } from '@/services/format';
import { useDebounced, useFetch, useTitle } from '@/services/hooks';

const ORDENS = [['', 'Nome'], ['mais_alugados', 'Mais alugados'], ['novidades', 'Novidades'], ['menor_preco', 'Menor preço'], ['maior_preco', 'Maior preço'], ['melhor_avaliados', 'Melhor avaliados']];
const LISTAS = ['categorias', 'tags', 'mecanicas', 'temas', 'designers', 'complexidade'] as const;
const normal = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export default function Catalogo() {
  useTitle('Acervo');
  const [params, setParams] = useSearchParams();
  const [painel, setPainel] = useState(false);
  const [texto, setTexto] = useState(params.get('q') ?? '');
  const busca = useDebounced(texto);
  const topo = useRef<HTMLDivElement>(null);
  const filtros = useFetch(() => get<Filtros>('/public/filtros'), []).data;

  const chave = params.toString();
  const consulta = Object.fromEntries([...new Set(params.keys())].map((k) => [k, (LISTAS as readonly string[]).includes(k) ? params.getAll(k) : params.get(k)]));
  const { data, loading, error } = useFetch(() => get<Pagina<Jogo>>('/public/jogos', consulta), [chave]);

  const mudar = (fn: (p: URLSearchParams) => void, replace = true) =>
    setParams((atual) => { const p = new URLSearchParams(atual); fn(p); p.delete('page'); return p; }, { replace });
  const definir = (k: string, v: string) => mudar((p) => (v ? p.set(k, v) : p.delete(k)));
  const alternar = (k: string, v: string) => mudar((p) => { const atuais = p.getAll(k); p.delete(k); (atuais.includes(v) ? atuais.filter((x) => x !== v) : [...atuais, v]).forEach((x) => p.append(k, x)); });

  useEffect(() => { if (busca.trim() !== (params.get('q') ?? '')) definir('q', busca.trim()); }, [busca]);
  // Voltar no navegador ou clicar num atalho também atualiza o campo de busca.
  const qUrl = params.get('q') ?? '';
  useEffect(() => { if (qUrl !== busca.trim()) setTexto(qUrl); }, [qUrl]);

  const ir = (page: number) => {
    setParams((atual) => { const p = new URLSearchParams(atual); p.set('page', String(page)); return p; });
    topo.current?.scrollIntoView({ block: 'start' });
  };
  const nome = (k: string, v: string) => k === 'categorias' ? filtros?.categorias.find((c) => c.slug === v)?.name ?? v : k === 'complexidade' ? filtros?.complexidades.find((c) => c.key === v)?.label ?? v : v;
  const ativos: [string, string, string][] = [
    ...LISTAS.flatMap((k) => params.getAll(k).map((v): [string, string, string] => [k, v, nome(k, v)])),
    ...(params.get('jogadores') ? [['jogadores', '', params.get('jogadores') === '1' ? '1 jogador' : `${params.get('jogadores')} jogadores`] as [string, string, string]] : []),
    ...(params.get('tempo') ? [['tempo', '', `Até ${params.get('tempo')} min`] as [string, string, string]] : []),
    ...(params.get('idade') ? [['idade', '', `A partir de ${params.get('idade')} anos`] as [string, string, string]] : []),
    ...(params.get('disponiveis') ? [['disponiveis', '', 'Disponíveis agora'] as [string, string, string]] : []),
    ...(params.get('fixos') ? [['fixos', '', 'Para jogar na loja'] as [string, string, string]] : []),
  ];

  return (
    <div className="container catalogo" ref={topo}>
      <div className="catalogo__topo">
        <h1 className="display">O <em>acervo</em></h1>
        <div className="busca busca--clara" role="search">
          <Icon name="search" size={20} />
          <input type="search" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Buscar por nome" aria-label="Buscar jogo por nome" maxLength={100} />
        </div>
      </div>

      <div className="catalogo__corpo">
        <aside className={`filtros${painel ? ' is-aberto' : ''}`} aria-label="Filtros">
          <div className="filtros__topo"><strong>Filtros</strong><button className="icon-btn" aria-label="Fechar filtros" onClick={() => setPainel(false)}><Icon name="x" /></button></div>
          <label className="check"><input type="checkbox" checked={!!params.get('disponiveis')} onChange={(e) => definir('disponiveis', e.target.checked ? '1' : '')} /> Disponíveis agora</label>
          <label className="check"><input type="checkbox" checked={!!params.get('fixos')} onChange={(e) => definir('fixos', e.target.checked ? '1' : '')} /> Para jogar na loja</label>

          <fieldset><legend>Quantos vão jogar?</legend>
            <div className="numeros">{['1', '2', '3', '4', '5', '6', '7', '8'].map((n) => <button key={n} type="button" aria-pressed={params.get('jogadores') === n} onClick={() => definir('jogadores', params.get('jogadores') === n ? '' : n)}>{n}</button>)}</div>
          </fieldset>
          <label className="campo">Tempo de jogo
            <select value={params.get('tempo') ?? ''} onChange={(e) => definir('tempo', e.target.value)}><option value="">Qualquer</option>{[15, 30, 60, 90, 120].map((t) => <option key={t} value={t}>Até {t} min</option>)}</select></label>
          <label className="campo">Idade do mais novo
            <select value={params.get('idade') ?? ''} onChange={(e) => definir('idade', e.target.value)}><option value="">Qualquer</option>{[4, 6, 8, 10, 12, 14, 18].map((t) => <option key={t} value={t}>{t} anos</option>)}</select></label>

          {filtros && <>
            <Grupo titulo="Complexidade" opcoes={filtros.complexidades.map((c) => ({ value: c.key, label: c.label }))} marcados={params.getAll('complexidade')} onChange={(v) => alternar('complexidade', v)} aberto />
            <Grupo titulo="Faixa de preço" opcoes={filtros.categorias.map((c) => ({ value: c.slug, label: `${c.name} · ${brl(c.price)}` }))} marcados={params.getAll('categorias')} onChange={(v) => alternar('categorias', v)} />
            <Grupo titulo="Tags" opcoes={comTotal(filtros.tags)} marcados={params.getAll('tags')} onChange={(v) => alternar('tags', v)} aberto />
            <Grupo titulo="Mecânica" opcoes={comTotal(filtros.mecanicas)} marcados={params.getAll('mecanicas')} onChange={(v) => alternar('mecanicas', v)} />
            <Grupo titulo="Tema" opcoes={comTotal(filtros.temas)} marcados={params.getAll('temas')} onChange={(v) => alternar('temas', v)} />
            <Grupo titulo="Designer" opcoes={comTotal(filtros.designers)} marcados={params.getAll('designers')} onChange={(v) => alternar('designers', v)} />
          </>}
          <button className="btn btn--ink btn--block filtros__ver" onClick={() => setPainel(false)}>Ver {data ? plural(data.total, 'jogo', 'jogos') : 'jogos'}</button>
        </aside>

        <section aria-busy={loading}>
          <div className="barra">
            <p role="status">{data ? plural(data.total, 'jogo', 'jogos') : 'Carregando…'}</p>
            <button className="btn btn--small barra__filtros" onClick={() => setPainel(true)}><Icon name="filter" size={15} /> Filtros{ativos.length > 0 && ` (${ativos.length})`}</button>
            <label>Ordenar por <select value={params.get('ordem') ?? ''} onChange={(e) => definir('ordem', e.target.value)}>{ORDENS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          </div>
          {ativos.length > 0 && (
            <div className="chips">
              {ativos.map(([k, v, l]) => <button key={k + v} onClick={() => (v ? alternar(k, v) : definir(k, ''))} aria-label={`Remover filtro ${l}`}>{l}<Icon name="x" size={13} /></button>)}
              <button className="chips__limpar" onClick={() => { setTexto(''); setParams({}, { replace: true }); }}>Limpar tudo</button>
            </div>
          )}
          {error && <p className="notice notice--error">{error.message}</p>}
          {data && !data.total && <div className="vazio"><p className="display display--sm">Nenhum jogo com esses filtros.</p><p>Tire um dos filtros ou <a href="/sugestao">peça uma indicação</a>.</p></div>}
          <div className={`grade grade--catalogo${loading && data ? ' is-carregando' : ''}`}>
            {data ? data.items.map((j) => <GameCard key={j.id} jogo={j} />) : !error && Array.from({ length: 9 }, (_, i) => <div key={i} className="card card--carregando" />)}
          </div>
          {data && data.pages > 1 && (
            <nav className="paginas" aria-label="Páginas">
              <button className="btn btn--small" disabled={data.page <= 1} onClick={() => ir(data.page - 1)}>Anterior</button>
              <span>Página {data.page} de {data.pages}</span>
              <button className="btn btn--small" disabled={data.page >= data.pages} onClick={() => ir(data.page + 1)}>Próxima</button>
            </nav>
          )}
        </section>
      </div>
    </div>
  );
}

const comTotal = (l: Opcao[]) => l.map((o) => ({ value: o.value, label: o.value, count: o.count }));

function Grupo({ titulo, opcoes, marcados, onChange, aberto }: { titulo: string; opcoes: { value: string; label: string; count?: number }[]; marcados: string[]; onChange: (v: string) => void; aberto?: boolean }) {
  const [q, setQ] = useState('');
  const [tudo, setTudo] = useState(false);
  const achados = q ? opcoes.filter((o) => normal(o.label).includes(normal(q))) : opcoes;
  const visiveis = tudo || q ? achados.slice(0, 60) : achados.filter((o, i) => i < 8 || marcados.includes(o.value));
  return (
    <details className="grupo" open={aberto || marcados.length > 0}>
      <summary>{titulo}<Icon name="chevron" size={16} /></summary>
      {opcoes.length > 12 && <input className="grupo__busca" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar" aria-label={`Buscar em ${titulo}`} />}
      {visiveis.map((o) => <label key={o.value} className="check"><input type="checkbox" checked={marcados.includes(o.value)} onChange={() => onChange(o.value)} /> {o.label}{o.count !== undefined && <small>{o.count}</small>}</label>)}
      {!q && opcoes.length > 8 && <button className="link" onClick={() => setTudo(!tudo)}>{tudo ? 'Ver menos' : 'Ver mais'}</button>}
    </details>
  );
}
