import { Link } from 'react-router-dom';
import { Jogo, Situacao } from '@/services/api';
import { brl, jogadores, nota } from '@/services/format';
import { useLoja } from '@/store/SiteContext';
import { Icon } from './Icon';

export const SITUACAO: Record<Situacao, string> = {
  DISPONIVEL: 'Disponível', ALUGADO: 'Alugado', RESERVADO: 'Reservado', COPIA_FIXA: 'Só para jogar na loja', INDISPONIVEL: 'Indisponível',
};

export function BotaoFavorito({ jogo }: { jogo: Jogo }) {
  const { favoritos, favoritar } = useLoja();
  const ativo = favoritos.includes(jogo.id);
  return (
    <button className={`fav${ativo ? ' is-on' : ''}`} aria-pressed={ativo} aria-label={`Favoritar ${jogo.name}`} onClick={() => favoritar(jogo.id)}>
      <Icon name="heart" size={19} fill={ativo} />
    </button>
  );
}

export function BotaoAlugar({ jogo, grande }: { jogo: Jogo; grande?: boolean }) {
  const { sacola, adicionar, limite } = useLoja();
  const classe = grande ? 'btn btn--red btn--block' : 'btn btn--red btn--small';
  if (jogo.situacao !== 'DISPONIVEL') return null;
  if (sacola.includes(jogo.id)) return <Link className={classe.replace('btn--red', 'btn--ink')} to="/sacola"><Icon name="check" size={15} /> Na sacola</Link>;
  const cheia = sacola.length >= limite;
  return <button className={classe} disabled={cheia} title={cheia ? `São no máximo ${limite} jogos por reserva` : undefined} aria-label={`Alugar ${jogo.name}`} onClick={() => adicionar(jogo.id)}>{cheia ? 'Sacola cheia' : 'Alugar'}</button>;
}

export default function GameCard({ jogo }: { jogo: Jogo }) {
  const { loja } = useLoja();
  const gente = jogadores(jogo.minPlayers, jogo.maxPlayers);
  return (
    <article className="card">
      <div className="card__media">
        <Link to={`/jogos/${jogo.slug}`} tabIndex={-1} aria-hidden="true">
          {jogo.imageUrl ? <img src={jogo.imageUrl} alt="" loading="lazy" /> : <span className="card__vazio jp">遊</span>}
        </Link>
        <BotaoFavorito jogo={jogo} />
      </div>
      <p className={`situacao situacao--${jogo.situacao}`}>{SITUACAO[jogo.situacao]}</p>
      <h3 className="card__nome"><Link to={`/jogos/${jogo.slug}`}>{jogo.name}</Link></h3>
      <ul className="meta">
        {gente && <li><Icon name="users" size={14} />{gente}<span className="sr-only"> jogadores</span></li>}
        {jogo.playTime && <li><Icon name="clock" size={14} />{jogo.playTime} min</li>}
        {jogo.rating && <li><Icon name="star" size={14} />{nota(jogo.rating)}<span className="sr-only"> no BoardGameGeek</span></li>}
      </ul>
      <div className="card__pe">
        {jogo.price !== null && jogo.situacao !== 'COPIA_FIXA'
          ? <p className="preco"><strong>{brl(jogo.price)}</strong>{loja && <span> / {loja.diasPadrao} dias</span>}</p> : <span />}
        <BotaoAlugar jogo={jogo} />
      </div>
    </article>
  );
}
