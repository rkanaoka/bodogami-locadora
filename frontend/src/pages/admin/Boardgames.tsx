import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Icon } from '@/components/Icon';
import { baixarCsv, enviarImagem, get, patch, post } from '@/services/api';
import { brl, dia, hojeISO } from '@/services/format';
import { useFetch } from '@/services/hooks';
import { Abas, Busca, Coluna, Formulario, itens, Modal, num, StatusCopia, STATUS_COPIA, STATUS_MANUAIS, Tabela, txt, useAcao, useLista } from './ui';

export interface Categoria { id: string; name: string; price: number; sortOrder: number; active: boolean; _count?: { copies: number } }
export interface Copia {
  id: string; number: number; status: string; location: string | null; notes: string | null; active: boolean; priceCategoryId: string | null; priceCategory: Categoria | null;
  boardgame: { id: string; name: string; slug: string; imageUrl: string | null; active: boolean }; _count: { rentals: number };
}
interface Game {
  id: string; name: string; slug: string; altNames: string | null; description: string | null; imageUrl: string | null; publisher: string | null; minPlayers: number | null; maxPlayers: number | null;
  playTime: number | null; minAge: number | null; complexity: number | null; rating: number | null; designers: string[]; mechanics: string[]; bggCategories: string[]; tags: string[]; featured: boolean; active: boolean;
  copies: (Omit<Copia, 'boardgame'> & { rentals: { id: string; status: string; rentedAt: string; returnedAt: string | null; customer: { id: string; name: string } }[] })[];
}

const ABAS: [string, string][] = [['TODOS', 'Todos'], ['DISPONIVEL', 'Disponível'], ['PARADOS', 'Parados'], ['ALUGADO', 'Alugado'], ['RESERVADO', 'Reservado'], ['COPIA_FIXA', 'Cópia fixa'],
  ['QUARENTENA', 'Quarentena'], ['INDISPONIVEL', 'Indisponível'], ['EXTRAVIADO', 'Extraviado'], ['MANUTENCAO', 'Manutenção'], ['DESATIVADOS', 'Desativados']];

export default function Boardgames() {
  const lista = useLista<Copia>('/admin/copias', { tab: 'TODOS' });
  const contagens = useFetch(() => get<Record<string, number>>('/admin/copias/contagens'), []);
  const categorias = useFetch(() => get<Categoria[]>('/admin/categorias'), []).data ?? [];
  const [params] = useSearchParams();
  const [novo, setNovo] = useState(false);
  const [ids, setIds] = useState<string[]>([]);
  const { rodar, ocupado } = useAcao();
  const aberto = params.get('id');
  const manterPagina = { page: lista.filtros.page ?? '' };
  const recarregar = () => { lista.reload(); contagens.reload(); };

  const lote = async (body: object, descricao: string) => {
    if (!window.confirm(`${descricao} em ${ids.length} cópia(s)? Cópias alugadas ou reservadas são ignoradas.`)) return;
    if (await rodar(() => patch('/admin/copias/lote', { ids, ...body }), 'Cópias atualizadas.')) { setIds([]); recarregar(); }
  };
  const colunas: Coluna<Copia>[] = [
    { titulo: 'Nome', campo: 'nome', celula: (c) => <button className="pessoa" onClick={() => lista.definir({ id: c.boardgame.id, ...manterPagina })}>{c.boardgame.imageUrl ? <img src={c.boardgame.imageUrl} alt="" loading="lazy" /> : <span className="avatar avatar--p">?</span>}<strong>{c.boardgame.name}</strong></button> },
    { titulo: 'Cópia', celula: (c) => <span className="fraco">cópia {c.number}</span> },
    { titulo: 'Localização', celula: (c) => c.location ?? '—' },
    { titulo: 'Status', campo: 'status', celula: (c) => <StatusCopia s={c.status} /> },
    { titulo: 'Categoria', campo: 'categoria', celula: (c) => (c.priceCategory ? <div className="pilha"><span>{c.priceCategory.name}</span><small>{brl(c.priceCategory.price)}</small></div> : <span className="fraco">Sem preço</span>) },
    { titulo: 'Aluguéis', campo: 'alugueis', classe: 'num', celula: (c) => c._count.rentals },
    { titulo: 'Anotações', classe: 'col-texto', celula: (c) => <span title={c.notes ?? ''}>{c.notes ?? '—'}</span> },
  ];
  return (
    <section className="painel painel--tela">
      <header className="ferramentas"><Busca lista={lista} placeholder="Pesquisar jogo, local ou anotação" /><h1>Boardgames</h1>
        <button className="b b--forte" onClick={() => setNovo(true)}><Icon name="plus" size={16} /> Novo jogo</button>
        <select aria-label="Filtrar por categoria" value={lista.filtros.categoria ?? ''} onChange={(e) => lista.definir({ categoria: e.target.value })}><option value="">Todas as categorias</option>{categorias.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <button className="b" disabled={ocupado} onClick={() => rodar(() => baixarCsv('/admin/copias/exportar', { tab: lista.aba, q: lista.filtros.q, categoria: lista.filtros.categoria }, `acervo-${hojeISO()}.csv`))}><Icon name="download" size={16} /> Exportar</button></header>
      <Abas itens={ABAS} atual={lista.aba} contagens={contagens.data} onChange={(tab) => { setIds([]); lista.definir({ tab }); }} />
      {lista.aba === 'PARADOS' && <p className="fraco">Cópias disponíveis que não saem há mais de 180 dias.</p>}
      {ids.length > 0 && <div className="lote"><strong>{ids.length} selecionada(s)</strong>
        <select aria-label="Mudar status" value="" onChange={(e) => lote({ status: e.target.value }, `Mudar o status para "${STATUS_COPIA[e.target.value][0]}"`)}><option value="">Mudar status…</option>{STATUS_MANUAIS.map((s) => <option key={s} value={s}>{STATUS_COPIA[s][0]}</option>)}</select>
        <select aria-label="Mudar categoria" value="" onChange={(e) => lote({ priceCategoryId: e.target.value }, 'Mudar a categoria')}><option value="">Mudar categoria…</option>{categorias.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <button className="b b--p" onClick={() => lote({ active: lista.aba === 'DESATIVADOS' }, lista.aba === 'DESATIVADOS' ? 'Reativar' : 'Desativar')}>{lista.aba === 'DESATIVADOS' ? 'Reativar' : 'Desativar'}</button>
        <button className="lnk" onClick={() => setIds([])}>Limpar</button></div>}
      <Tabela lista={lista} colunas={colunas} vazio="Nenhuma cópia nesta aba." selecao={{ ids, mudar: setIds }} />
      {novo && <Modal titulo="Novo jogo" onClose={() => setNovo(false)} largo><JogoForm categorias={categorias} onSaved={(id) => { setNovo(false); recarregar(); lista.definir({ id, ...manterPagina }); }} /></Modal>}
      {aberto && <Ficha key={aberto} id={aberto} categorias={categorias} onClose={() => lista.definir({ id: '', ...manterPagina })} onSaved={recarregar} />}
    </section>
  );
}

function Ficha({ id, categorias, onClose, onSaved }: { id: string; categorias: Categoria[]; onClose: () => void; onSaved: () => void }) {
  const { data: g, error, reload } = useFetch(() => get<Game>(`/admin/jogos/${id}`), [id]);
  const [editar, setEditar] = useState(false);
  const { rodar, ocupado } = useAcao();
  const pronto = () => { reload(); onSaved(); };
  return (
    <Modal titulo={g?.name ?? 'Jogo'} onClose={onClose} largo>
      {error && <p className="nota nota--erro">{error.message}</p>}
      {g && (editar ? <JogoForm game={g} categorias={categorias} onSaved={() => { setEditar(false); pronto(); }} /> : <>
        <div className="ficha-jogo">{g.imageUrl && <img src={g.imageUrl} alt="" />}<div>
          <p className="fraco">{[g.minPlayers && `${g.minPlayers}–${g.maxPlayers ?? g.minPlayers} jogadores`, g.playTime && `${g.playTime} min`, g.minAge && `${g.minAge}+`, g.publisher].filter(Boolean).join(' · ')}</p>
          <p>{g.tags.join(', ') || 'Sem tags'}</p>{!g.active && <p className="nota nota--alerta">Este jogo está desativado e não aparece no site.</p>}
          <div className="botoes"><button className="b" onClick={() => setEditar(true)}><Icon name="edit" size={15} /> Editar jogo</button><a className="b" href={`/jogos/${g.slug}`} target="_blank" rel="noopener">Ver no site</a></div></div></div>
        <h3>Cópias</h3>
        {g.copies.map((c) => <CopiaLinha key={`${c.id}-${c.status}`} c={c} categorias={categorias} onSaved={pronto} />)}
        <button className="b" disabled={ocupado} onClick={async () => { if (await rodar(() => post(`/admin/jogos/${g.id}/copias`, { priceCategoryId: g.copies[0]?.priceCategoryId ?? null }), 'Cópia adicionada.')) pronto(); }}><Icon name="plus" size={15} /> Adicionar cópia</button>
        <h3>Últimos aluguéis</h3>
        {g.copies.some((c) => c.rentals.length) ? <ul className="historico">{g.copies.flatMap((c) => c.rentals.map((r) => ({ ...r, n: c.number }))).sort((a, b) => b.rentedAt.localeCompare(a.rentedAt)).slice(0, 8).map((r) => <li key={r.id}>{dia(r.rentedAt)} <strong>{r.customer.name}</strong> <span className="fraco">cópia {r.n} · {r.returnedAt ? `devolvido em ${dia(r.returnedAt)}` : 'com o cliente'}</span></li>)}</ul> : <p className="fraco">Nunca foi alugado.</p>}
      </>)}
    </Modal>
  );
}

function CopiaLinha({ c, categorias, onSaved }: { c: Game['copies'][number]; categorias: Categoria[]; onSaved: () => void }) {
  const { rodar, ocupado } = useAcao();
  const emUso = c.status === 'ALUGADO' || c.status === 'RESERVADO';
  const opcoes = !emUso ? STATUS_MANUAIS : c.status === 'ALUGADO' ? ['ALUGADO', 'EXTRAVIADO'] : ['RESERVADO'];
  return (
    <form className="copia" onSubmit={async (e) => {
      e.preventDefault(); const f = new FormData(e.currentTarget);
      if (await rodar(() => patch(`/admin/copias/${c.id}`, { status: txt(f, 'status'), priceCategoryId: txt(f, 'cat'), location: txt(f, 'location'), notes: txt(f, 'notes'), active: f.has('active') || emUso }), `Cópia ${c.number} salva.`)) onSaved();
    }}>
      <strong>Cópia {c.number}</strong>
      <label className="c">Status<select name="status" defaultValue={c.status}>{opcoes.map((s) => <option key={s} value={s}>{STATUS_COPIA[s][0]}</option>)}</select></label>
      <label className="c">Categoria<select name="cat" defaultValue={c.priceCategoryId ?? ''}><option value="">Sem preço (não aluga)</option>{categorias.map((k) => <option key={k.id} value={k.id}>{k.name} · {brl(k.price)}</option>)}</select></label>
      <label className="c">Localização<input name="location" defaultValue={c.location ?? ''} maxLength={80} /></label>
      <label className="c">Anotações<input name="notes" defaultValue={c.notes ?? ''} maxLength={1000} /></label>
      <label className="ck"><input type="checkbox" name="active" defaultChecked={c.active} disabled={emUso} /> Ativa</label>
      <button className="b b--p" disabled={ocupado}>Salvar</button>
    </form>
  );
}

function JogoForm({ game: g, categorias, onSaved }: { game?: Game; categorias: Categoria[]; onSaved: (id: string) => void }) {
  const { rodar, ocupado } = useAcao();
  const [imagem, setImagem] = useState(g?.imageUrl ?? '');
  return (
    <Formulario ocupado={ocupado} onSubmit={(f) => rodar(async () => {
      const body = {
        name: txt(f, 'name'), altNames: txt(f, 'altNames'), description: txt(f, 'description'), publisher: txt(f, 'publisher'), imageUrl: imagem,
        ...Object.fromEntries(['minPlayers', 'maxPlayers', 'playTime', 'minAge', 'complexity', 'rating'].map((k) => [k, num(f, k)])),
        ...Object.fromEntries(['designers', 'mechanics', 'bggCategories', 'tags'].map((k) => [k, itens(f, k)])),
        featured: f.has('featured'), active: f.has('active'),
      };
      const salvo = g ? await patch<{ id: string }>(`/admin/jogos/${g.id}`, body) : await post<{ id: string }>('/admin/jogos', { ...body, priceCategoryId: txt(f, 'priceCategoryId'), status: txt(f, 'status') });
      onSaved(salvo.id);
    }, 'Jogo salvo.')}>
      <div className="form-jogo">
        <div className="capa">{imagem ? <img src={imagem} alt="" /> : <span className="fraco">Sem capa</span>}
          <label className="b b--p">Enviar capa<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => { const file = e.target.files?.[0]; if (file) rodar(async () => setImagem(await enviarImagem(file))); e.target.value = ''; }} /></label>
          {imagem && <button type="button" className="lnk" onClick={() => setImagem('')}>Remover</button>}</div>
        <div className="form">
          <label className="c">Nome<input name="name" defaultValue={g?.name} required maxLength={200} autoFocus /></label>
          <div className="par"><label className="c">Editora<input name="publisher" defaultValue={g?.publisher ?? ''} maxLength={120} /></label><label className="c">Nomes alternativos<input name="altNames" defaultValue={g?.altNames ?? ''} /></label></div>
          {!g && <div className="par"><label className="c">Categoria de preço<select name="priceCategoryId"><option value="">Sem preço (não aluga)</option>{categorias.filter((c) => c.active).map((c) => <option key={c.id} value={c.id}>{c.name} · {brl(c.price)}</option>)}</select></label>
            <label className="c">Status da 1ª cópia<select name="status">{STATUS_MANUAIS.map((s) => <option key={s} value={s}>{STATUS_COPIA[s][0]}</option>)}</select></label></div>}
        </div>
      </div>
      <div className="seis">
        <label className="c">Jogadores mín.<input name="minPlayers" type="number" min={1} defaultValue={g?.minPlayers ?? ''} /></label><label className="c">Jogadores máx.<input name="maxPlayers" type="number" min={1} defaultValue={g?.maxPlayers ?? ''} /></label>
        <label className="c">Duração (min)<input name="playTime" type="number" min={1} defaultValue={g?.playTime ?? ''} /></label><label className="c">Idade mínima<input name="minAge" type="number" min={0} defaultValue={g?.minAge ?? ''} /></label>
        <label className="c">Complexidade (1 a 5)<input name="complexity" type="number" min={1} max={5} step="0.01" defaultValue={g?.complexity ?? ''} /></label><label className="c">Nota BGG (0 a 10)<input name="rating" type="number" min={0} max={10} step="0.01" defaultValue={g?.rating ?? ''} /></label>
      </div>
      <label className="c">Descrição<textarea name="description" rows={6} defaultValue={g?.description ?? ''} maxLength={10000} /></label>
      <div className="par"><label className="c">Tags, separadas por vírgula<textarea name="tags" rows={2} defaultValue={g?.tags.join(', ')} /></label><label className="c">Mecânicas<textarea name="mechanics" rows={2} defaultValue={g?.mechanics.join(', ')} /></label></div>
      <div className="par"><label className="c">Temas<textarea name="bggCategories" rows={2} defaultValue={g?.bggCategories.join(', ')} /></label><label className="c">Designers<textarea name="designers" rows={2} defaultValue={g?.designers.join(', ')} /></label></div>
      <label className="ck"><input type="checkbox" name="featured" defaultChecked={g?.featured} /> Destacar na página inicial</label>
      <label className="ck"><input type="checkbox" name="active" defaultChecked={g?.active ?? true} /> Mostrar no site</label>
    </Formulario>
  );
}
