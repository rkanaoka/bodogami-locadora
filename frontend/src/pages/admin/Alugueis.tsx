import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Icon, WhatsIcon } from '@/components/Icon';
import { baixarCsv, get, Loja, patch, post } from '@/services/api';
import { brl, dia, difDias, hojeISO, plural, somaDias, whats } from '@/services/format';
import { useFetch } from '@/services/hooks';
import { prazo } from '@/store/SiteContext';
import type { Copia } from './Boardgames';
import { Cliente, ClienteForm } from './Clientes';
import { Abas, BotaoIcone, Buscador, Busca, Coluna, Formulario, Modal, Selo, Tabela, txt, useAcao, useLista } from './ui';

interface Aluguel {
  id: string; status: 'ATIVO' | 'EM_NEGOCIACAO' | 'DEVOLVIDO'; rentedAt: string; dueAt: string; returnedAt: string | null; price: number; viaPlan: boolean; notes: string | null;
  copy: { id: string; number: number; boardgame: { id: string; name: string } }; customer: { id: string; name: string; phone: string | null; email: string | null };
}
const ABAS: [string, string][] = [['TODOS', 'Todos'], ['HOJE', 'Devolver hoje'], ['AMANHA', 'Devolver amanhã'], ['ALUGADO', 'Alugado'], ['ATRASADO', 'Atrasado'], ['EM_NEGOCIACAO', 'Em negociação'], ['DEVOLVIDO', 'Devolvido']];

function StatusAluguel({ r }: { r: Aluguel }) {
  if (r.status === 'DEVOLVIDO') return <Selo tom="verde">Devolvido</Selo>;
  if (r.status === 'EM_NEGOCIACAO') return <Selo tom="ambar">Em negociação</Selo>;
  const atraso = difDias(hojeISO(), r.dueAt);
  if (atraso > 0) return <Selo tom="vermelho">Atrasado há {plural(atraso, 'dia', 'dias')}</Selo>;
  return <Selo tom="azul">{atraso === 0 ? 'Devolve hoje' : `Alugado, faltam ${plural(-atraso, 'dia', 'dias')}`}</Selo>;
}

function lembrete(r: Aluguel) {
  const nome = r.customer.name.split(' ')[0];
  return difDias(hojeISO(), r.dueAt) > 0
    ? `Olá, ${nome}! O prazo do jogo ${r.copy.boardgame.name} venceu em ${dia(r.dueAt)}. Quando você consegue devolver? Bodogami`
    : `Olá, ${nome}! O jogo ${r.copy.boardgame.name} está com você até ${dia(r.dueAt)}. Se precisar de mais tempo, é só avisar. Bodogami`;
}

export default function Alugueis() {
  const lista = useLista<Aluguel>('/admin/alugueis', { tab: 'TODOS' });
  const contagens = useFetch(() => get<Record<string, number>>('/admin/alugueis/contagens'), []);
  const [params] = useSearchParams();
  const [ids, setIds] = useState<string[]>([]);
  const [devolver, setDevolver] = useState<string[] | null>(null);
  const [editar, setEditar] = useState<Aluguel | null>(null);
  const { rodar, ocupado } = useAcao();
  const pronto = () => { setIds([]); setDevolver(null); setEditar(null); lista.reload(); contagens.reload(); };

  const colunas: Coluna<Aluguel>[] = [
    { titulo: 'Jogo', campo: 'jogo', celula: (r) => <div className="pilha"><strong>{r.copy.boardgame.name}</strong><small>cópia {r.copy.number}</small></div> },
    { titulo: 'Cliente', campo: 'cliente', celula: (r) => <div className="cliente"><Link to={`/admin/clientes?id=${r.customer.id}`}>{r.customer.name}</Link>
      {r.status !== 'DEVOLVIDO' && r.customer.phone && <a className="ibtn ibtn--p verde" title="Lembrar pelo WhatsApp" aria-label={`WhatsApp de ${r.customer.name}`} href={whats(r.customer.phone, lembrete(r))} target="_blank" rel="noopener"><WhatsIcon size={15} /></a>}
      {r.status !== 'DEVOLVIDO' && r.customer.email && <BotaoIcone icone="mail" rotulo={`E-mail para ${r.customer.name}`} href={`mailto:${r.customer.email}?subject=${encodeURIComponent(`Aluguel: ${r.copy.boardgame.name}`)}&body=${encodeURIComponent(lembrete(r))}`} />}</div> },
    { titulo: 'Status', celula: (r) => <StatusAluguel r={r} /> },
    { titulo: 'Alugado em', campo: 'data', celula: (r) => dia(r.rentedAt) },
    { titulo: 'Previsão', campo: 'previsao', celula: (r) => dia(r.dueAt) },
    { titulo: 'Devolvido em', campo: 'devolvido', celula: (r) => dia(r.returnedAt) },
    { titulo: 'Valor', classe: 'num', celula: (r) => (r.viaPlan ? 'Plano' : brl(r.price)) },
    { titulo: 'Anotações', classe: 'col-texto', celula: (r) => <span title={r.notes ?? ''}>{r.notes ?? '—'}</span> },
    { titulo: 'Ações', classe: 'col-acoes', celula: (r) => <div className="botoes">{r.status !== 'DEVOLVIDO' && <button className="b b--p" onClick={() => setDevolver([r.id])}><Icon name="undo" size={14} /> Devolver</button>}<BotaoIcone icone="edit" rotulo="Editar aluguel" onClick={() => setEditar(r)} /></div> },
  ];
  return (
    <section className="painel painel--tela">
      <header className="ferramentas"><Busca lista={lista} placeholder="Pesquisar por jogo ou cliente" /><h1>Aluguéis</h1>
        <button className="b b--forte" onClick={() => lista.definir({ novo: '1' })}><Icon name="plus" size={16} /> Novo aluguel</button>
        <button className="b" disabled={ocupado} onClick={() => rodar(() => baixarCsv('/admin/alugueis/exportar', { tab: lista.aba, q: lista.filtros.q }, `alugueis-${hojeISO()}.csv`))}><Icon name="download" size={16} /> Exportar</button></header>
      <Abas itens={ABAS} atual={lista.aba} contagens={contagens.data} onChange={(tab) => { setIds([]); lista.definir({ tab, sort: '', dir: '' }); }} />
      {ids.length > 0 && <div className="lote"><strong>{ids.length} selecionado(s)</strong><button className="b b--p" onClick={() => setDevolver(ids)}><Icon name="undo" size={14} /> Devolver todos</button><button className="lnk" onClick={() => setIds([])}>Limpar</button></div>}
      <Tabela lista={lista} colunas={colunas} vazio="Nenhum aluguel nesta aba." selecao={{ ids, mudar: setIds, pode: (r) => r.status !== 'DEVOLVIDO' }} />
      {params.get('novo') && <NovoAluguel onClose={() => lista.definir({ novo: '' })} onSaved={() => { lista.definir({ novo: '' }); pronto(); }} />}
      {devolver && <Modal titulo={`Devolver ${plural(devolver.length, 'jogo', 'jogos')}`} onClose={() => setDevolver(null)}>
        <Formulario ocupado={ocupado} rotulo="Registrar devolução" onSubmit={async (f) => { if (await rodar(() => post('/admin/alugueis/devolver', { ids: devolver, destino: txt(f, 'destino') }), 'Devolução registrada.')) pronto(); }}>
          <fieldset className="opcoes"><legend>Para onde vai a caixa?</legend>
            <label className="ck"><input type="radio" name="destino" value="DISPONIVEL" defaultChecked /> Estante: conferido, já pode alugar</label>
            <label className="ck"><input type="radio" name="destino" value="QUARENTENA" /> Quarentena: falta conferir as peças</label>
            <label className="ck"><input type="radio" name="destino" value="MANUTENCAO" /> Manutenção: peça faltando ou dano</label></fieldset>
        </Formulario></Modal>}
      {editar && <Editar r={editar} onClose={() => setEditar(null)} onSaved={pronto} />}
    </section>
  );
}

function Editar({ r, onClose, onSaved }: { r: Aluguel; onClose: () => void; onSaved: () => void }) {
  const { rodar, ocupado } = useAcao();
  const aberto = r.status !== 'DEVOLVIDO';
  return (
    <Modal titulo={r.copy.boardgame.name} onClose={onClose}>
      <p className="fraco">{r.customer.name} · alugado em {dia(r.rentedAt)}</p>
      {aberto && <div className="renovar"><span>Renovar por mais</span>{[7, 14, 31].map((d) => <button key={d} className="b b--p" disabled={ocupado} onClick={async () => { if (await rodar(() => post(`/admin/alugueis/${r.id}/renovar`, { days: d }), `Renovado por ${d} dias.`)) onSaved(); }}>{d} dias</button>)}</div>}
      <Formulario ocupado={ocupado} onSubmit={async (f) => { if (await rodar(() => patch(`/admin/alugueis/${r.id}`, { notes: txt(f, 'notes'), ...(aberto ? { dueAt: txt(f, 'dueAt'), status: txt(f, 'status') } : {}) }), 'Aluguel salvo.')) onSaved(); }}>
        {aberto && <div className="par"><label className="c">Previsão de retorno<input type="date" name="dueAt" required defaultValue={r.dueAt.slice(0, 10)} /></label>
          <label className="c">Situação<select name="status" defaultValue={r.status}><option value="ATIVO">Alugado</option><option value="EM_NEGOCIACAO">Em negociação</option></select></label></div>}
        <label className="c">Anotações<textarea name="notes" rows={3} defaultValue={r.notes ?? ''} maxLength={1000} /></label>
      </Formulario>
    </Modal>
  );
}

function NovoAluguel({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const loja = useFetch(() => get<Loja>('/public/loja'), []).data;
  const [cliente, setCliente] = useState<{ id: string; name: string } | null>(null);
  const [cadastrar, setCadastrar] = useState(false);
  const [copias, setCopias] = useState<Copia[]>([]);
  const [dias, setDias] = useState('');
  const [plano, setPlano] = useState(false);
  const ficha = useFetch(() => (cliente ? get<{ termSignedAt: string | null; plano: { nome: string; maxGames: number; emUso: number } | null; rentals: { status: string; dueAt: string }[] }>(`/admin/clientes/${cliente.id}`) : Promise.resolve(null)), [cliente?.id]).data;
  const { rodar, ocupado } = useAcao();
  const padrao = loja ? (plano ? loja.diasPlano : prazo(loja, copias.length)) : 7;
  const n = Number(dias) || padrao;
  const atrasos = ficha?.rentals.filter((r) => r.status === 'ATIVO' && difDias(hojeISO(), r.dueAt) > 0).length ?? 0;

  if (cadastrar) return <Modal titulo="Novo cliente" onClose={() => setCadastrar(false)}><ClienteForm onSaved={(c) => { setCliente(c); setCadastrar(false); }} /></Modal>;
  return (
    <Modal titulo="Novo aluguel" onClose={onClose} largo>
      <Formulario ocupado={ocupado} rotulo="Registrar aluguel" onSubmit={async (f) => {
        if (await rodar(async () => {
          if (!cliente) throw new Error('Escolha o cliente.');
          if (!copias.length) throw new Error('Escolha ao menos um jogo.');
          await post('/admin/alugueis', { customerId: cliente.id, copyIds: copias.map((c) => c.id), days: n, usarPlano: plano, notes: txt(f, 'notes') });
        }, 'Aluguel registrado.')) onSaved();
      }}>
        {cliente ? <div className="escolhido"><div><strong>{cliente.name}</strong>{ficha && !ficha.termSignedAt && <Selo tom="ambar">Termo pendente</Selo>}{atrasos > 0 && <Selo tom="vermelho">{plural(atrasos, 'jogo atrasado', 'jogos atrasados')}</Selo>}</div><button type="button" className="lnk" onClick={() => { setCliente(null); setPlano(false); }}>Trocar</button></div>
          : <><Buscador<Cliente> url="/admin/clientes" rotulo="Cliente" placeholder="Nome, e-mail ou telefone" onPick={setCliente} render={(c) => <><strong>{c.name}</strong><small>{c.phone ?? c.email}</small></>} /><button type="button" className="lnk" onClick={() => setCadastrar(true)}>Cadastrar cliente novo</button></>}
        {ficha?.plano && <label className="ck"><input type="checkbox" checked={plano} onChange={(e) => setPlano(e.target.checked)} /> Usar o plano {ficha.plano.nome} ({ficha.plano.emUso} de {ficha.plano.maxGames} em uso), sem cobrança</label>}
        <Buscador<Copia> url="/admin/copias" params={{ tab: 'DISPONIVEL' }} rotulo="Jogos" placeholder="Nome do jogo" excluir={copias.map((c) => c.id)} onPick={(c) => setCopias([...copias, c])}
          render={(c) => <><strong>{c.boardgame.name}</strong><small>cópia {c.number}{c.location && ` · ${c.location}`} · {c.priceCategory ? brl(c.priceCategory.price) : 'sem preço'}</small></>} />
        {copias.length > 0 && <ul className="escolhidos">{copias.map((c) => <li key={c.id}><span>{c.boardgame.name} <span className="fraco">cópia {c.number}</span></span><span>{plano ? 'Plano' : brl(c.priceCategory?.price ?? 0)}</span><BotaoIcone icone="x" rotulo={`Remover ${c.boardgame.name}`} onClick={() => setCopias(copias.filter((x) => x.id !== c.id))} /></li>)}</ul>}
        <div className="par"><label className="c">Prazo em dias<input type="number" min={1} max={365} value={dias} placeholder={String(padrao)} onChange={(e) => setDias(e.target.value)} /></label>
          <div className="total"><span>Devolver até <strong>{dia(somaDias(hojeISO(), n))}</strong></span><span>Total <strong>{brl(plano ? 0 : copias.reduce((s, c) => s + (c.priceCategory?.price ?? 0), 0))}</strong></span></div></div>
        <label className="c">Anotações<input name="notes" maxLength={1000} /></label>
      </Formulario>
    </Modal>
  );
}
