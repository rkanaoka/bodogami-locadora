import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Icon, WhatsIcon } from '@/components/Icon';
import { baixarCsv, get, post, put } from '@/services/api';
import { brl, data, dia, difDias, hojeISO, iniciais, plural, whats } from '@/services/format';
import { useFetch } from '@/services/hooks';
import { Abas, Busca, Coluna, Formulario, Modal, Selo, Tabela, txt, useAcao, useLista } from './ui';

export interface Cliente {
  id: string; name: string; email: string | null; phone: string | null; document: string | null; birthDate: string | null; address: string | null; notes: string | null;
  termSignedAt: string | null; source: 'SITE' | 'ADMIN'; createdAt: string; lastRental: string | null; plan: string | null; totalRentals: number; totalOrders: number; activeRentals: number; yearRentals: number;
}
interface Detalhe extends Cliente {
  plano: { nome: string; maxGames: number; emUso: number; endsAt: string } | null;
  rentals: { id: string; status: string; rentedAt: string; dueAt: string; returnedAt: string | null; price: number; copy: { number: number; boardgame: { name: string } } }[];
}

const ABAS: [string, string][] = [['TODOS', 'Todos'], ['ALUGADOS', 'Com jogos alugados'], ['ATRASADOS', 'Com jogos atrasados'], ['SUMIDOS', 'Assinantes sumidos'], ['PARARAM', 'Pararam de alugar']];
const haDias = (iso: string) => { const n = difDias(hojeISO(), iso); return n <= 0 ? 'hoje' : `há ${plural(n, 'dia', 'dias')}`; };

export default function Clientes() {
  const lista = useLista<Cliente>('/admin/clientes', { tab: 'TODOS' });
  const contagens = useFetch(() => get<Record<string, number>>('/admin/clientes/contagens'), []);
  const [params] = useSearchParams();
  const [novo, setNovo] = useState(false);
  const { rodar } = useAcao();
  const aberto = params.get('id');
  const abrir = (id: string) => lista.definir({ id, page: lista.filtros.page ?? '' });
  const recarregar = () => { lista.reload(); contagens.reload(); };

  const colunas: Coluna<Cliente>[] = [
    { titulo: 'Cliente', celula: (c) => <button className="pessoa" onClick={() => abrir(c.id)}><span className="avatar avatar--p">{iniciais(c.name)}</span><span><strong>{c.name}</strong>{c.plan && <small>Plano {c.plan}</small>}</span></button> },
    { titulo: 'Contato', celula: (c) => <div className="pilha">{c.phone && <a href={whats(c.phone)} target="_blank" rel="noopener"><WhatsIcon size={13} /> {c.phone}</a>}{c.email && <a href={`mailto:${c.email}`}><Icon name="mail" size={13} /> {c.email}</a>}{!c.phone && !c.email && '—'}</div> },
    { titulo: 'Último aluguel', celula: (c) => (c.lastRental ? <div className="pilha"><span>{haDias(c.lastRental)}</span><small>{dia(c.lastRental)}</small></div> : <span className="fraco">Nunca alugou</span>) },
    { titulo: 'Atividade', celula: (c) => (c.totalRentals || c.totalOrders ? <div className="pilha"><span>{plural(c.yearRentals, 'aluguel', 'aluguéis')} no último ano</span><small>{c.totalRentals} no total · {plural(c.totalOrders, 'pedido', 'pedidos')}</small>{c.activeRentals > 0 && <span className="azul">{plural(c.activeRentals, 'alugado', 'alugados')}</span>}</div> : <span className="fraco">Sem atividade</span>) },
    { titulo: 'Termo', celula: (c) => (c.termSignedAt ? <Selo tom="verde">Assinado</Selo> : <Selo tom="ambar">Pendente</Selo>) },
    { titulo: 'Cadastro', celula: (c) => <div className="pilha"><span>{data(c.createdAt)}</span><small>{c.source === 'SITE' ? 'pelo site' : 'pelo admin'}</small></div> },
  ];
  return (
    <section className="painel painel--tela">
      <header className="ferramentas"><Busca lista={lista} placeholder="Pesquisar clientes" /><h1>Clientes</h1>
        <button className="b b--forte" onClick={() => setNovo(true)}><Icon name="plus" size={16} /> Novo cliente</button>
        <button className="b" onClick={() => rodar(() => baixarCsv('/admin/clientes/exportar', { tab: lista.aba, q: lista.filtros.q }, `clientes-${hojeISO()}.csv`))}><Icon name="download" size={16} /> Exportar</button></header>
      <div className="abas-linha"><Abas itens={ABAS} atual={lista.aba} contagens={contagens.data} onChange={(tab) => lista.definir({ tab })} />
        <label className="ordenar">Ordenar por <select value={lista.filtros.sort ?? ''} onChange={(e) => lista.definir({ sort: e.target.value })}><option value="">Cadastro mais recente</option><option value="nome">Nome</option><option value="alugueis">Mais aluguéis</option></select></label></div>
      <Tabela lista={lista} colunas={colunas} vazio="Nenhum cliente por aqui." />
      {novo && <Modal titulo="Novo cliente" onClose={() => setNovo(false)}><ClienteForm onSaved={(c) => { setNovo(false); recarregar(); abrir(c.id); }} /></Modal>}
      {aberto && <Ficha key={aberto} id={aberto} onClose={() => lista.definir({ id: '', page: lista.filtros.page ?? '' })} onSaved={recarregar} />}
    </section>
  );
}

function Ficha({ id, onClose, onSaved }: { id: string; onClose: () => void; onSaved: () => void }) {
  const { data: c, error, reload } = useFetch(() => get<Detalhe>(`/admin/clientes/${id}`), [id]);
  const [editar, setEditar] = useState(false);
  return (
    <Modal titulo={c?.name ?? 'Cliente'} onClose={onClose} largo>
      {error && <p className="nota nota--erro">{error.message}</p>}
      {c && (editar ? <ClienteForm cliente={c} onSaved={() => { setEditar(false); reload(); onSaved(); }} /> : <>
        <dl className="dados">
          <div><dt>Telefone</dt><dd>{c.phone ? <a href={whats(c.phone)} target="_blank" rel="noopener">{c.phone}</a> : '—'}</dd></div>
          <div><dt>E-mail</dt><dd>{c.email ?? '—'}</dd></div><div><dt>Documento</dt><dd>{c.document ?? '—'}</dd></div>
          <div><dt>Nascimento</dt><dd>{dia(c.birthDate)}</dd></div><div><dt>Termo</dt><dd>{c.termSignedAt ? `Assinado em ${data(c.termSignedAt)}` : 'Pendente'}</dd></div>
          <div><dt>Assinatura</dt><dd>{c.plano ? `${c.plano.nome} até ${dia(c.plano.endsAt)} (${c.plano.emUso} de ${c.plano.maxGames} jogos em uso)` : 'Sem plano'}</dd></div>
          <div className="dados__cheio"><dt>Endereço</dt><dd>{c.address ?? '—'}</dd></div>
          {c.notes && <div className="dados__cheio"><dt>Anotações</dt><dd>{c.notes}</dd></div>}
        </dl>
        <button className="b" onClick={() => setEditar(true)}><Icon name="edit" size={15} /> Editar cadastro</button>
        <h3>Últimos aluguéis</h3>
        {c.rentals.length ? <div className="tabela"><table><thead><tr><th>Jogo</th><th>Alugado</th><th>Previsão</th><th>Devolvido</th><th>Valor</th></tr></thead><tbody>
          {c.rentals.map((r) => <tr key={r.id}><td>{r.copy.boardgame.name} <span className="fraco">cópia {r.copy.number}</span></td><td>{dia(r.rentedAt)}</td><td>{r.status === 'ATIVO' && difDias(hojeISO(), r.dueAt) > 0 ? <span className="vermelho">{dia(r.dueAt)}</span> : dia(r.dueAt)}</td><td>{dia(r.returnedAt)}</td><td>{brl(r.price)}</td></tr>)}
        </tbody></table></div> : <p className="fraco">Este cliente ainda não alugou.</p>}
      </>)}
    </Modal>
  );
}

export function ClienteForm({ cliente: c, onSaved }: { cliente?: Cliente; onSaved: (c: Cliente) => void }) {
  const { rodar, ocupado } = useAcao();
  return (
    <Formulario ocupado={ocupado} onSubmit={(f) => rodar(async () => {
      const body = { ...Object.fromEntries(['name', 'phone', 'email', 'document', 'birthDate', 'address', 'notes'].map((k) => [k, txt(f, k)])), termSigned: f.has('termSigned') };
      onSaved(await (c ? put<Cliente>(`/admin/clientes/${c.id}`, body) : post<Cliente>('/admin/clientes', body)));
    }, 'Cliente salvo.')}>
      <label className="c">Nome<input name="name" defaultValue={c?.name} required maxLength={120} autoFocus /></label>
      <div className="par"><label className="c">WhatsApp<input name="phone" type="tel" defaultValue={c?.phone ?? ''} maxLength={30} /></label><label className="c">E-mail<input name="email" type="email" defaultValue={c?.email ?? ''} /></label></div>
      <div className="par"><label className="c">CPF ou RG<input name="document" defaultValue={c?.document ?? ''} maxLength={20} /></label><label className="c">Nascimento<input name="birthDate" type="date" defaultValue={c?.birthDate?.slice(0, 10) ?? ''} /></label></div>
      <label className="c">Endereço<input name="address" defaultValue={c?.address ?? ''} maxLength={500} /></label>
      <label className="c">Anotações<textarea name="notes" rows={3} defaultValue={c?.notes ?? ''} maxLength={2000} /></label>
      <label className="ck"><input type="checkbox" name="termSigned" defaultChecked={!!c?.termSignedAt} /> Termo de locação assinado</label>
    </Formulario>
  );
}
