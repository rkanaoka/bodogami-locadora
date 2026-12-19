import { useState } from 'react';
import { Link } from 'react-router-dom';
import { WhatsIcon } from '@/components/Icon';
import { Pagina, post, StatusPedido } from '@/services/api';
import { brl, dataHora, plural, whats } from '@/services/format';
import { Abas, Busca, Confirmar, Selo, useAcao, useLista } from './ui';

interface Pedido {
  id: string; code: number; token: string; status: StatusPedido; contactName: string; contactPhone: string; contactEmail: string; days: number; total: number; notes: string | null; createdAt: string;
  customer: { id: string; name: string; termSignedAt: string | null }; items: { id: string; price: number; copy: { number: number; location: string | null; boardgame: { name: string; imageUrl: string | null } } }[];
}
const ABAS: [string, string][] = [['PENDENTE', 'Pendentes'], ['CONFIRMADO', 'Confirmados'], ['RETIRADO', 'Retirados'], ['CANCELADO', 'Cancelados'], ['', 'Todos']];
const TOM = { PENDENTE: 'ambar', CONFIRMADO: 'azul', RETIRADO: 'verde', CANCELADO: 'cinza' } as const;
const NOME = { PENDENTE: 'Pendente', CONFIRMADO: 'Confirmado', RETIRADO: 'Retirado', CANCELADO: 'Cancelado' };

export default function Pedidos() {
  const [aba, setAba] = useState('PENDENTE');
  const lista = useLista<Pedido>('/admin/pedidos', { status: aba, perPage: '20' }, 'status');
  const dados = lista.data as (Pagina<Pedido> & { counts: Record<string, number> }) | null;
  const { rodar, ocupado } = useAcao();
  const [cancelar, setCancelar] = useState<Pedido | null>(null);
  const agir = async (p: Pedido, acao: string, ok: string) => { if (await rodar(() => post(`/admin/pedidos/${p.id}/${acao}`), ok)) lista.reload(); };

  return (
    <section className="painel painel--tela">
      <header className="ferramentas"><Busca lista={lista} placeholder="Pesquisar por número, cliente ou jogo" /><h1>Pedidos</h1></header>
      <Abas itens={ABAS} atual={aba} contagens={dados?.counts} onChange={(s) => { setAba(s); lista.definir({ page: '' }); }} />
      {lista.error && <p className="nota nota--erro">{lista.error.message}</p>}
      <div className="pedidos">
        {dados?.items.map((p) => (
          <article key={p.id} className="pedido-adm">
            <header><h2>nº {p.code}</h2><Selo tom={TOM[p.status]}>{NOME[p.status]}</Selo><span className="fraco">{dataHora(p.createdAt)}</span></header>
            <div className="pedido-adm__cliente"><Link to={`/admin/clientes?id=${p.customer.id}`}><strong>{p.contactName}</strong></Link>{!p.customer.termSignedAt && <Selo tom="ambar">Termo pendente</Selo>}
              <span>{p.contactPhone} · {p.contactEmail}</span>{p.notes && <q>{p.notes}</q>}</div>
            <ul>{p.items.map((i) => <li key={i.id}>{i.copy.boardgame.imageUrl && <img src={i.copy.boardgame.imageUrl} alt="" />}<span>{i.copy.boardgame.name} <span className="fraco">cópia {i.copy.number}{i.copy.location && ` · ${i.copy.location}`}</span></span><span>{brl(i.price)}</span></li>)}</ul>
            <footer><span>{plural(p.items.length, 'jogo', 'jogos')} por {p.days} dias · <strong>{brl(p.total)}</strong></span>
              <div className="botoes">
                <a className="b b--p" href={whats(p.contactPhone, `Olá, ${p.contactName.split(' ')[0]}! Aqui é da Bodogami, sobre a sua reserva nº ${p.code}. Acompanhe em ${location.origin}/pedido/${p.token}`)} target="_blank" rel="noopener"><WhatsIcon size={14} /> WhatsApp</a>
                {(p.status === 'PENDENTE' || p.status === 'CONFIRMADO') && <button className="b b--p" disabled={ocupado} onClick={() => setCancelar(p)}>Cancelar</button>}
                {p.status === 'PENDENTE' && <button className="b b--p" disabled={ocupado} onClick={() => agir(p, 'confirmar', 'Pedido confirmado.')}>Confirmar</button>}
                {(p.status === 'PENDENTE' || p.status === 'CONFIRMADO') && <button className="b b--p b--forte" disabled={ocupado} onClick={() => agir(p, 'retirar', 'Retirada registrada. Os aluguéis já estão contando.')}>Registrar retirada</button>}
              </div></footer>
          </article>
        ))}
        {dados && !dados.items.length && <p className="vazio-adm">Nenhum pedido aqui.</p>}
      </div>
      {dados && dados.pages > 1 && <div className="paginacao"><span>{dados.total} no total</span><div><button className="b b--p" disabled={dados.page <= 1} onClick={() => lista.definir({ page: String(dados.page - 1) })}>Anterior</button><span>{dados.page} de {dados.pages}</span><button className="b b--p" disabled={dados.page >= dados.pages} onClick={() => lista.definir({ page: String(dados.page + 1) })}>Próxima</button></div></div>}
      {cancelar && <Confirmar titulo={`Cancelar o pedido nº ${cancelar.code}?`} texto={`Os jogos de ${cancelar.contactName} voltam a ficar disponíveis no site. O cliente não é avisado automaticamente.`} rotulo="Cancelar pedido" ocupado={ocupado} onClose={() => setCancelar(null)} onConfirm={async () => { await agir(cancelar, 'cancelar', 'Pedido cancelado.'); setCancelar(null); }} />}
    </section>
  );
}
