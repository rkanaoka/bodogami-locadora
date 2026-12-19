import { Link } from 'react-router-dom';
import { WhatsIcon } from '@/components/Icon';
import { Icon } from '@/components/Icon';
import { get } from '@/services/api';
import { brl, dataHora, difDias, iniciais, plural, whats } from '@/services/format';
import { useFetch } from '@/services/hooks';
import { useAuth } from '@/store/AuthContext';
import { Selo } from './ui';

interface Aluguel { id: string; dueAt: string; customer: { id: string; name: string; phone: string | null }; copy: { number: number; boardgame: { name: string } } }
interface Dados {
  hoje: string; aniversarios: { id: string; name: string }[]; devolucoes: Aluguel[]; amanha: number; atrasados: Aluguel[]; totalAtrasados: number; atrasadosSemana: number;
  pedidos: { pendentes: number; confirmados: number; lista: { id: string; code: number; name: string; status: string; total: number; jogos: number; createdAt: string }[] };
  ocupacao: { alugados: number; total: number };
}

export default function Dashboard() {
  const { data: d, error } = useFetch(() => get<Dados>('/admin/relatorios/dashboard'), []);
  const { pode } = useAuth();
  if (error) return <p className="nota nota--erro">{error.message}</p>;
  if (!d) return <p className="fraco">Carregando…</p>;

  const porCliente = [...new Map(d.devolucoes.map((r) => [r.customer.id, r.customer])).values()].map((c) => ({ c, jogos: d.devolucoes.filter((r) => r.customer.id === c.id).map((r) => r.copy.boardgame.name) }));
  const hoje = new Date(d.hoje).toLocaleDateString('pt-BR', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const { alugados, total } = d.ocupacao;
  return (
    <>
      <header className="titulo"><div><h1>{hoje.charAt(0).toUpperCase() + hoje.slice(1)}</h1><p className="fraco">Visão geral da loja</p></div>
        {pode('locacoes') && <Link className="b b--forte" to="/admin/alugueis?novo=1"><Icon name="plus" size={16} /> Novo aluguel</Link>}</header>

      {d.aniversarios.length > 0 && <p className="aniversarios"><Icon name="cake" size={16} /> Aniversário hoje: {d.aniversarios.map((c, i) => <span key={c.id}>{i > 0 && ', '}<Link to={`/admin/clientes?id=${c.id}`}>{c.name}</Link></span>)}</p>}

      <div className="numeros-adm">
        <Link to="/admin/alugueis?tab=HOJE" className="painel"><span>Devoluções hoje</span><strong>{d.devolucoes.length}</strong><small>de {plural(porCliente.length, 'cliente', 'clientes')} · amanhã: {d.amanha}</small></Link>
        <Link to="/admin/alugueis?tab=ATRASADO&sort=previsao&dir=desc" className={`painel${d.totalAtrasados ? ' painel--alerta' : ''}`}><span>Atrasados recentes</span><strong>{d.totalAtrasados}</strong><small>até 60 dias · {d.atrasadosSemana} desta semana</small></Link>
        <Link to="/admin/pedidos" className="painel"><span>Pedidos em aberto</span><strong>{d.pedidos.pendentes + d.pedidos.confirmados}</strong><small>{d.pedidos.pendentes} aguardando confirmação</small></Link>
        <Link to="/admin/boardgames?tab=ALUGADO" className="painel"><span>Jogos em casa de clientes</span><strong>{alugados} <em>/ {total}</em></strong><i className="medidor"><i style={{ width: `${total ? (alugados / total) * 100 : 0}%` }} /></i></Link>
      </div>

      <div className="duas">
        <section className="painel painel--lista"><header><h2>Devoluções de hoje</h2><Link to="/admin/alugueis?tab=HOJE">Ver todas</Link></header>
          {porCliente.map(({ c, jogos }) => <Linha key={c.id} cliente={c} texto={jogos.join(', ')} msg={`Olá, ${c.name.split(' ')[0]}! Passando para lembrar que hoje é o dia de devolver: ${jogos.join(', ')}. Se precisar de mais tempo, é só avisar. Bodogami`} />)}
          {!porCliente.length && <p className="vazio-adm">Nenhuma devolução prevista para hoje.</p>}</section>

        <section className="painel painel--lista"><header><h2>Atrasados recentes</h2><Link to="/admin/alugueis?tab=ATRASADO&sort=previsao&dir=desc">Ver todos</Link></header>
          {d.atrasados.map((r) => { const dias = difDias(d.hoje, r.dueAt); return <Linha key={r.id} cliente={r.customer} alerta texto={<>{r.copy.boardgame.name} · <b className="vermelho">{plural(dias, 'dia', 'dias')}</b></>} msg={`Olá, ${r.customer.name.split(' ')[0]}! O prazo do jogo ${r.copy.boardgame.name} venceu há ${plural(dias, 'dia', 'dias')}. Quando você consegue devolver? Bodogami`} />; })}
          {!d.atrasados.length && <p className="vazio-adm">Nenhum atraso recente.</p>}</section>

        <section className="painel painel--lista"><header><h2>Pedidos em aberto</h2><Link to="/admin/pedidos">Ver todos</Link></header>
          {d.pedidos.lista.map((p) => <div className="linha" key={p.id}><div><strong>nº {p.code} · {p.name}</strong><span>{plural(p.jogos, 'jogo', 'jogos')} · {brl(p.total)} · {dataHora(p.createdAt)}</span></div><Selo tom={p.status === 'PENDENTE' ? 'ambar' : 'verde'}>{p.status === 'PENDENTE' ? 'Pendente' : 'Confirmado'}</Selo></div>)}
          {!d.pedidos.lista.length && <p className="vazio-adm">Nenhum pedido esperando.</p>}</section>
      </div>
    </>
  );
}

function Linha({ cliente, texto, msg, alerta }: { cliente: Aluguel['customer']; texto: React.ReactNode; msg: string; alerta?: boolean }) {
  return (
    <div className="linha"><span className={`avatar avatar--p${alerta ? ' avatar--alerta' : ''}`} aria-hidden="true">{iniciais(cliente.name)}</span>
      <div><Link to={`/admin/clientes?id=${cliente.id}`}><strong>{cliente.name}</strong></Link><span>{texto}</span></div>
      {cliente.phone && <a className="ibtn ibtn--p verde" href={whats(cliente.phone, msg)} target="_blank" rel="noopener" title="Lembrar pelo WhatsApp" aria-label={`Lembrar ${cliente.name} pelo WhatsApp`}><WhatsIcon size={16} /></a>}</div>
  );
}
