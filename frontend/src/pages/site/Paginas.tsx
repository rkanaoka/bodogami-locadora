import { Link } from 'react-router-dom';
import GameCard from '@/components/GameCard';
import { Icon } from '@/components/Icon';
import { get, Jogo, Plano } from '@/services/api';
import { brl, whats } from '@/services/format';
import { useFetch, useTitle } from '@/services/hooks';
import { useLoja } from '@/store/SiteContext';

export function Planos() {
  useTitle('Planos');
  const { loja } = useLoja();
  const { data, error } = useFetch(() => get<Plano[]>('/public/planos'), []);
  return (
    <div className="container">
      <header className="cabeca"><h1 className="display display--lg">O plano é <em>se divertir</em></h1>
        <p className="lead">Acesso ao acervo com trocas ilimitadas durante todo o mês. Terminou um jogo? Traga de volta e leve outro.</p></header>
      {error && <p className="notice notice--error">{error.message}</p>}
      <div className="planos">
        {data?.map((p) => (
          <article key={p.id} className="plano">
            <p className="plano__qtd">{p.maxGames}<span>{p.maxGames === 1 ? 'jogo por vez' : 'jogos por vez'}</span></p>
            <h2 className="display display--sm">{p.name}</h2>
            <p className="preco preco--grande"><strong>{brl(p.price)}</strong> <span>por mês</span></p>
            <ul>{p.features.map((f) => <li key={f}><Icon name="check" size={16} />{f}</li>)}</ul>
            {loja && <a className="btn btn--red btn--block" href={whats(loja.whatsapp, `Olá! Quero assinar o plano ${p.name} da locadora.`)} target="_blank" rel="noopener">Assinar pelo WhatsApp</a>}
          </article>
        ))}
      </div>
    </div>
  );
}

export function Favoritos() {
  useTitle('Favoritos');
  const { favoritos } = useLoja();
  const { data } = useFetch(() => (favoritos.length ? get<Jogo[]>('/public/jogos-por-id', { ids: favoritos }) : Promise.resolve([])), []);
  const lista = data?.filter((j) => favoritos.includes(j.id));
  return (
    <div className="container">
      <header className="cabeca"><h1 className="display">Seus <em>favoritos</em></h1><p className="muted">Ficam guardados neste navegador.</p></header>
      {lista && !lista.length && <div className="vazio"><p>Toque no coração de um jogo para guardá-lo aqui.</p><Link className="btn btn--ink" to="/jogos">Ver o acervo</Link></div>}
      <div className="grade">{lista?.map((j) => <GameCard key={j.id} jogo={j} />)}</div>
    </div>
  );
}

export function NaoEncontrado() {
  useTitle('Página não encontrada');
  return (
    <div className="container cabeca nao-achei">
      <p className="jp" aria-hidden="true">迷子</p>
      <h1 className="display">Esta peça <em>se perdeu.</em></h1>
      <p className="lead">A página não existe ou o jogo saiu do acervo.</p>
      <Link className="btn btn--red" to="/jogos">Ver o acervo</Link>
    </div>
  );
}
