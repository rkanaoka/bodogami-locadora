import { Link, useParams } from 'react-router-dom';
import GameCard, { BotaoAlugar, BotaoFavorito, SITUACAO } from '@/components/GameCard';
import { Icon, WhatsIcon } from '@/components/Icon';
import { get, JogoDetalhe } from '@/services/api';
import { brl, jogadores, nota, whats } from '@/services/format';
import { useFetch, useTitle } from '@/services/hooks';
import { useLoja } from '@/store/SiteContext';
import { NaoEncontrado } from './Paginas';

export default function Jogo() {
  const { slug } = useParams();
  const { loja } = useLoja();
  const { data: j, error } = useFetch(() => get<JogoDetalhe>(`/public/jogos/${slug}`), [slug]);
  useTitle(j?.name);

  if (error) return error.status === 404 ? <NaoEncontrado /> : <div className="container"><p className="notice notice--error">{error.message}</p></div>;
  if (!j || j.slug !== slug) return <div className="container jogo"><div className="card--carregando jogo__foto" /></div>;

  const aviso = `Olá! Quero saber quando o ${j.name} estará disponível para alugar.`;
  return (
    <div className="container">
      <nav className="trilha" aria-label="Você está em"><Link to="/jogos">Acervo</Link><span aria-hidden="true">/</span>{j.name}</nav>
      <div className="jogo">
        <div className="jogo__foto">{j.imageUrl ? <img src={j.imageUrl} alt={`Caixa do jogo ${j.name}`} /> : <span className="card__vazio jp">遊</span>}</div>

        <div className="jogo__info">
          <p className={`situacao situacao--${j.situacao}`}>{SITUACAO[j.situacao]}</p>
          <h1 className="display display--md">{j.name}</h1>
          <dl className="ficha">
            {j.minPlayers && <div><dt>Jogadores</dt><dd>{jogadores(j.minPlayers, j.maxPlayers)}</dd></div>}
            {j.playTime && <div><dt>Duração</dt><dd>{j.playTime} min</dd></div>}
            {j.minAge && <div><dt>Idade</dt><dd>{j.minAge}+</dd></div>}
            {j.rating && <div><dt>Nota no BGG</dt><dd>{nota(j.rating)}</dd></div>}
          </dl>

          <div className="alugar">
            {j.situacao === 'COPIA_FIXA'
              ? <p>Este fica na loja. <strong>Venha jogar com a gente</strong>: é só pedir na mesa.</p>
              : <>
                {j.price !== null && loja && <p className="preco preco--grande"><strong>{brl(j.price)}</strong> <span>por {loja.diasPadrao} dias</span></p>}
                {j.situacao === 'DISPONIVEL' ? <BotaoAlugar jogo={j} grande />
                  : loja && <a className="btn btn--ink btn--block" href={whats(loja.whatsapp, aviso)} target="_blank" rel="noopener"><WhatsIcon /> Perguntar quando volta</a>}
                {loja && <p className="alugar__nota">Levando {loja.jogosPrazoEstendido} jogos ou mais, o prazo sobe para {loja.diasEstendido} dias. Retirada na Liberdade.</p>}
              </>}
            <BotaoFavorito jogo={j} />
          </div>

          {j.complexity && (
            <div className="peso">
              <div><span>Complexidade</span><strong>{j.faixa}</strong></div>
              <div className="peso__barra" role="img" aria-label={`${nota(j.complexity)} de 5`}><i style={{ width: `${(j.complexity / 5) * 100}%` }} /></div>
            </div>
          )}
          <Termos titulo="Tags" campo="tags" itens={j.tags} />
          <Termos titulo="Mecânica" campo="mecanicas" itens={j.mechanics} />
          <Termos titulo="Tema" campo="temas" itens={j.bggCategories} />
          <Termos titulo="Designer" campo="designers" itens={j.designers} />
        </div>

        <div className="jogo__texto">
          {j.description && <><h2 className="display display--sm">Sobre o jogo</h2>{j.description.split(/\n\n+/).map((p, i) => <p key={i}>{p}</p>)}</>}
          {j.publisher && <p className="muted">Editora: {j.publisher}</p>}
          {j.altNames && <p className="muted">Também conhecido como {j.altNames}</p>}
        </div>
      </div>

      {j.parecidos.length > 0 && <section className="vitrine"><h2 className="display">Se você gosta <em>deste</em></h2><div className="grade">{j.parecidos.map((p) => <GameCard key={p.id} jogo={p} />)}</div></section>}
      <Link className="link voltar" to="/jogos"><Icon name="search" size={15} /> Ver o acervo completo</Link>
    </div>
  );
}

function Termos({ titulo, campo, itens }: { titulo: string; campo: string; itens: string[] }) {
  if (!itens.length) return null;
  return <div className="termos"><h2>{titulo}</h2><p>{itens.map((t) => <Link key={t} to={`/jogos?${campo}=${encodeURIComponent(t)}`}>{t}</Link>)}</p></div>;
}
