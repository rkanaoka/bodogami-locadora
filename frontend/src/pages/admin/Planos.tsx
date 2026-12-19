import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '@/components/Icon';
import { get, Plano, post, put } from '@/services/api';
import { brl, dia, difDias, hojeISO, plural, somaDias } from '@/services/format';
import { useFetch } from '@/services/hooks';
import type { Cliente } from './Clientes';
import { Abas, Busca, Buscador, Coluna, Confirmar, Formulario, Modal, num, Selo, Tabela, txt, useAcao, useLista } from './ui';

interface Assinatura { id: string; startsAt: string; endsAt: string; canceledAt: string | null; notes: string | null; plan: Plano; customer: { id: string; name: string; phone: string | null; _count: { rentals: number } } }
type PlanoAdm = Plano & { _count: { subscriptions: number } };

export default function Planos() {
  const planos = useFetch(() => get<PlanoAdm[]>('/admin/planos'), []);
  const lista = useLista<Assinatura>('/admin/planos/assinaturas', { tab: 'ATIVAS' });
  const [editar, setEditar] = useState<PlanoAdm | 'novo' | null>(null);
  const [assinar, setAssinar] = useState(false);
  const [cancelar, setCancelar] = useState<Assinatura | null>(null);
  const { rodar, ocupado } = useAcao();
  const pronto = () => { setEditar(null); setAssinar(false); setCancelar(null); planos.reload(); lista.reload(); };
  const ativa = (s: Assinatura) => !s.canceledAt && difDias(s.endsAt, hojeISO()) >= 0;

  const colunas: Coluna<Assinatura>[] = [
    { titulo: 'Cliente', celula: (s) => <Link to={`/admin/clientes?id=${s.customer.id}`}><strong>{s.customer.name}</strong></Link> },
    { titulo: 'Plano', celula: (s) => s.plan.name },
    { titulo: 'Jogos em uso', celula: (s) => `${s.customer._count.rentals} de ${s.plan.maxGames}` },
    { titulo: 'Período', celula: (s) => `${dia(s.startsAt)} a ${dia(s.endsAt)}` },
    { titulo: 'Situação', celula: (s) => { const faltam = difDias(s.endsAt, hojeISO()); return s.canceledAt ? <Selo tom="cinza">Cancelada</Selo> : faltam < 0 ? <Selo tom="cinza">Encerrada</Selo> : difDias(s.startsAt, hojeISO()) > 0 ? <Selo tom="azul">Agendada</Selo> : faltam <= 5 ? <Selo tom="ambar">{faltam ? `Vence em ${plural(faltam, 'dia', 'dias')}` : 'Vence hoje'}</Selo> : <Selo tom="verde">Ativa</Selo>; } },
    { titulo: '', classe: 'col-acoes', celula: (s) => ativa(s) && <button className="b b--p" onClick={() => setCancelar(s)}>Cancelar</button> },
  ];
  return (
    <>
      <section className="painel painel--tela">
        <header className="ferramentas"><h1>Planos</h1><button className="b" onClick={() => setEditar('novo')}><Icon name="plus" size={16} /> Novo plano</button></header>
        <div className="numeros-adm">{planos.data?.map((p) => <button key={p.id} className="painel" onClick={() => setEditar(p)}><span>{p.name}{!p.active && ' (oculto)'}</span><strong>{brl(p.price)}</strong><small>{plural(p.maxGames, 'jogo', 'jogos')} por vez · {plural(p._count.subscriptions, 'assinante', 'assinantes')}</small></button>)}</div>
      </section>
      <section className="painel painel--tela">
        <header className="ferramentas"><Busca lista={lista} placeholder="Pesquisar cliente" /><h1>Assinaturas</h1><button className="b b--forte" onClick={() => setAssinar(true)}><Icon name="plus" size={16} /> Nova assinatura</button></header>
        <Abas itens={[['ATIVAS', 'Ativas'], ['ENCERRADAS', 'Encerradas'], ['TODAS', 'Todas']]} atual={lista.aba} onChange={(tab) => lista.definir({ tab })} />
        <Tabela lista={lista} colunas={colunas} vazio="Nenhuma assinatura aqui." />
      </section>
      {editar && <Modal titulo={editar === 'novo' ? 'Novo plano' : editar.name} onClose={() => setEditar(null)}><PlanoForm p={editar === 'novo' ? undefined : editar} onSaved={pronto} /></Modal>}
      {assinar && <Modal titulo="Nova assinatura" onClose={() => setAssinar(false)}><AssinaturaForm planos={planos.data ?? []} onSaved={pronto} /></Modal>}
      {cancelar && <Confirmar titulo="Cancelar assinatura?" texto={`${cancelar.customer.name} perde o plano ${cancelar.plan.name} agora. Os jogos que já estão com o cliente continuam alugados até a devolução.`} rotulo="Cancelar assinatura" ocupado={ocupado} onClose={() => setCancelar(null)} onConfirm={async () => { if (await rodar(() => post(`/admin/planos/assinaturas/${cancelar.id}/cancelar`), 'Assinatura cancelada.')) pronto(); }} />}
    </>
  );
}

function PlanoForm({ p, onSaved }: { p?: Plano; onSaved: () => void }) {
  const { rodar, ocupado } = useAcao();
  return (
    <Formulario ocupado={ocupado} onSubmit={async (f) => {
      const body = { name: txt(f, 'name'), tagline: txt(f, 'tagline'), price: num(f, 'price'), maxGames: num(f, 'maxGames'), sortOrder: p?.sortOrder ?? 99, active: f.has('active'), features: txt(f, 'features').split('\n').map((l) => l.trim()).filter(Boolean) };
      if (await rodar(() => (p ? put(`/admin/planos/${p.id}`, body) : post('/admin/planos', body)), 'Plano salvo.')) onSaved();
    }}>
      <label className="c">Nome<input name="name" required defaultValue={p?.name} maxLength={80} /></label>
      <div className="par"><label className="c">Preço por mês (R$)<input name="price" type="number" step="0.01" min={0} required defaultValue={p?.price} /></label><label className="c">Jogos por vez<input name="maxGames" type="number" min={1} required defaultValue={p?.maxGames ?? 1} /></label></div>
      <label className="c">Frase curta<input name="tagline" defaultValue={p?.tagline ?? ''} maxLength={200} /></label>
      <label className="c">Benefícios, um por linha<textarea name="features" rows={4} defaultValue={p?.features.join('\n')} /></label>
      <label className="ck"><input type="checkbox" name="active" defaultChecked={p?.active ?? true} /> Mostrar no site</label>
    </Formulario>
  );
}

function AssinaturaForm({ planos, onSaved }: { planos: Plano[]; onSaved: () => void }) {
  const [cliente, setCliente] = useState<Cliente | null>(null);
  const { rodar, ocupado } = useAcao();
  return (
    <Formulario ocupado={ocupado} rotulo="Criar assinatura" onSubmit={async (f) => {
      if (await rodar(async () => { if (!cliente) throw new Error('Escolha o cliente.'); await post('/admin/planos/assinaturas', { customerId: cliente.id, ...Object.fromEntries(['planId', 'startsAt', 'endsAt', 'notes'].map((k) => [k, txt(f, k)])) }); }, 'Assinatura criada.')) onSaved();
    }}>
      {cliente ? <div className="escolhido"><strong>{cliente.name}</strong><button type="button" className="lnk" onClick={() => setCliente(null)}>Trocar</button></div>
        : <Buscador<Cliente> url="/admin/clientes" rotulo="Cliente" placeholder="Nome, e-mail ou telefone" onPick={setCliente} render={(c) => <><strong>{c.name}</strong><small>{c.phone ?? c.email}</small></>} />}
      <label className="c">Plano<select name="planId" required>{planos.filter((p) => p.active).map((p) => <option key={p.id} value={p.id}>{p.name} · {brl(p.price)}</option>)}</select></label>
      <div className="par"><label className="c">Início<input type="date" name="startsAt" required defaultValue={hojeISO()} /></label><label className="c">Fim<input type="date" name="endsAt" required defaultValue={somaDias(hojeISO(), 30)} /></label></div>
      <label className="c">Anotações<input name="notes" maxLength={1000} /></label>
    </Formulario>
  );
}
