import { FormEvent, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Icon, WhatsIcon } from '@/components/Icon';
import { get, Jogo, post, StatusPedido } from '@/services/api';
import { brl, plural, whats } from '@/services/format';
import { useFetch, useTitle } from '@/services/hooks';
import { prazo, useLoja } from '@/store/SiteContext';
import { NaoEncontrado } from './Paginas';

export function Sacola() {
  useTitle('Sacola');
  const { loja, sacola, remover, esvaziar } = useLoja();
  const navigate = useNavigate();
  const { data, error, loading, reload } = useFetch(() => (sacola.length ? get<Jogo[]>('/public/jogos-por-id', { ids: sacola }) : Promise.resolve([])), []);
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  const jogos = (data ?? []).filter((j) => sacola.includes(j.id));
  const livres = jogos.filter((j) => j.situacao === 'DISPONIVEL');
  const total = livres.reduce((s, j) => s + (j.price ?? 0), 0);
  const ocupados = data ? sacola.length - livres.length : 0;

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErro(''); setEnviando(true);
    try {
      const r = await post<{ token: string }>('/public/pedidos', { ...Object.fromEntries(new FormData(e.currentTarget)), gameIds: livres.map((j) => j.id) });
      esvaziar();
      navigate(`/pedido/${r.token}`, { replace: true });
    } catch (err) { setErro((err as Error).message); setEnviando(false); reload(); }
  }

  if (!sacola.length) return (
    <div className="container cabeca"><h1 className="display">Sua sacola está <em>vazia</em></h1><p className="lead">Escolha os jogos no acervo e volte aqui para reservar.</p><Link className="btn btn--red" to="/jogos">Ver o acervo</Link></div>
  );
  return (
    <div className="container sacola">
      <section>
        <h1 className="display">Sua <em>sacola</em></h1>
        {error && <p className="notice notice--error">{error.message}</p>}
        {!data && loading && <p>Carregando…</p>}
        <ul className="itens">
          {jogos.map((j) => (
            <li key={j.id} className={j.situacao !== 'DISPONIVEL' ? 'is-fora' : ''}>
              {j.imageUrl ? <img src={j.imageUrl} alt="" /> : <span className="card__vazio jp">遊</span>}
              <div><Link to={`/jogos/${j.slug}`}>{j.name}</Link>{j.situacao !== 'DISPONIVEL' && <p>Não está mais disponível; fica fora da reserva.</p>}</div>
              <strong>{j.situacao === 'DISPONIVEL' && j.price !== null && brl(j.price)}</strong>
              <button className="icon-btn" aria-label={`Tirar ${j.name} da sacola`} onClick={() => remover(j.id)}><Icon name="x" /></button>
            </li>
          ))}
        </ul>
        {loja && livres.length > 0 && (
          <dl className="resumo">
            <div><dt>Prazo</dt><dd>{prazo(loja, livres.length)} dias a partir da retirada</dd></div>
            <div><dt>Total, pago na retirada</dt><dd><strong>{brl(total)}</strong></dd></div>
          </dl>
        )}
        {loja && livres.length > 0 && livres.length < loja.jogosPrazoEstendido && <p className="muted">Com {loja.jogosPrazoEstendido} jogos ou mais, o prazo sobe para {loja.diasEstendido} dias.</p>}
        <Link className="link" to="/jogos">Escolher mais jogos</Link>
      </section>

      <form className="formulario" onSubmit={enviar}>
        <h2 className="display display--sm">Para quem é a reserva?</h2>
        <label className="campo">Nome completo<input name="name" required minLength={3} maxLength={120} autoComplete="name" /></label>
        <label className="campo">WhatsApp com DDD<input name="phone" required type="tel" inputMode="tel" maxLength={20} autoComplete="tel-national" placeholder="(11) 90000-0000" /></label>
        <label className="campo">E-mail<input name="email" required type="email" maxLength={200} autoComplete="email" /></label>
        <label className="campo">Quando pretende retirar? (opcional)<textarea name="notes" rows={2} maxLength={500} /></label>
        <input className="isca" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
        {erro && <p className="notice notice--error" role="alert">{erro}</p>}
        {ocupados > 0 && livres.length > 0 && <p className="muted">{plural(ocupados, 'jogo fica', 'jogos ficam')} de fora por não estar disponível.</p>}
        <button className="btn btn--red btn--block" disabled={enviando || !livres.length}>{enviando ? 'Reservando…' : `Reservar ${plural(livres.length, 'jogo', 'jogos')}`}</button>
        <p className="formulario__nota">Nada é cobrado agora. Usamos seus dados só para combinar a retirada e controlar o aluguel.</p>
      </form>
    </div>
  );
}

interface Pedido { code: number; status: StatusPedido; days: number; total: number; firstName: string; items: { name: string; slug: string; imageUrl: string | null; price: number }[] }
const MENSAGEM: Record<StatusPedido, [string, string, string]> = {
  PENDENTE: ['Reserva', 'recebida', 'Separamos os jogos para você. Chame a loja no WhatsApp para combinar o dia da retirada.'],
  CONFIRMADO: ['Pode vir', 'buscar', 'A loja confirmou a sua reserva. Os jogos estão separados à sua espera.'],
  RETIRADO: ['Bom', 'jogo!', 'Os jogos já estão com você. Se precisar de mais tempo, fale com a loja.'],
  CANCELADO: ['Reserva', 'cancelada', 'Os jogos voltaram para o acervo. Se foi engano, fale com a loja.'],
};

export function PedidoStatus() {
  const { token } = useParams();
  const { loja } = useLoja();
  const { data: p, error } = useFetch(() => get<Pedido>(`/public/pedidos/${token}`), [token]);
  useTitle(p ? `Reserva nº ${p.code}` : undefined);
  if (error) return error.status === 404 ? <NaoEncontrado /> : <div className="container cabeca"><p className="notice notice--error">{error.message}</p></div>;
  if (!p) return <div className="container cabeca"><p>Carregando…</p></div>;
  const [a, b, texto] = MENSAGEM[p.status];
  const msg = `Olá! Fiz a reserva nº ${p.code} na locadora (${p.items.map((i) => i.name).join(', ')}). Quero combinar a retirada.`;
  return (
    <div className="container pedido">
      <header className="cabeca"><h1 className="display display--lg">{a} <em>{b}</em></h1><p className="lead">{p.firstName}, {texto.charAt(0).toLowerCase() + texto.slice(1)}</p>
        {loja && <a className="btn btn--red" href={whats(loja.whatsapp, p.status === 'PENDENTE' ? msg : `Olá! É sobre a reserva nº ${p.code} da locadora.`)} target="_blank" rel="noopener"><WhatsIcon /> {p.status === 'PENDENTE' ? 'Combinar a retirada' : 'Falar com a loja'}</a>}</header>
      <section>
        <h2 className="display display--sm">Reserva nº {p.code}</h2>
        <ul className="itens">{p.items.map((i) => <li key={i.slug}>{i.imageUrl ? <img src={i.imageUrl} alt="" /> : <span className="card__vazio jp">遊</span>}<div><Link to={`/jogos/${i.slug}`}>{i.name}</Link></div><strong>{brl(i.price)}</strong></li>)}</ul>
        <dl className="resumo"><div><dt>Prazo</dt><dd>{p.days} dias a partir da retirada</dd></div><div><dt>Total, pago na retirada</dt><dd><strong>{brl(p.total)}</strong></dd></div>
          {loja && <div><dt>Onde</dt><dd>{loja.endereco}</dd></div>}</dl>
        <p className="muted">Guarde o endereço desta página para acompanhar a reserva.</p>
      </section>
    </div>
  );
}
