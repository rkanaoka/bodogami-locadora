import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import GameCard from '@/components/GameCard';
import { Icon } from '@/components/Icon';
import { get, Jogo, Plano } from '@/services/api';
import { brl } from '@/services/format';
import { useFetch } from '@/services/hooks';
import { useLoja } from '@/store/SiteContext';
import { Horarios } from './Layout';

interface Inicio { total: number; disponiveis: number; destaques: Jogo[]; maisAlugados: Jogo[]; novidades: Jogo[] }

const ATALHOS = [
  ['Só nós dois', 'jogadores=2&tags=Bom+para+2+jogadores'], ['Festa cheia', 'tags=Bom+para+festas'],
  ['Com crianças', 'tags=Bom+para+crianças'], ['Todos contra o jogo', 'tags=Cooperativo'], ['Primeira vez', 'tags=Para+quem+está+começando'],
];

export default function Home() {
  const { loja } = useLoja();
  const { data } = useFetch(() => get<Inicio>('/public/inicio'), []);
  const planos = useFetch(() => get<Plano[]>('/public/planos'), []);
  const [q, setQ] = useState('');
  const navigate = useNavigate();
  const buscar = (e: FormEvent) => { e.preventDefault(); navigate(q.trim() ? `/jogos?q=${encodeURIComponent(q.trim())}` : '/jogos'); };

  return (
    <>
      <section className="hero theme-dark">
        <div className="hero__media"><img src="/img/acervo-estante.webp" alt="" /></div>
        <div className="hero__shade" />
        <p className="hero__vertical jp" lang="ja" aria-hidden="true">遊びを、家へ。</p>
        <div className="container hero__content">
          {loja?.aviso && <p className="aviso">{loja.aviso}</p>}
          <h1 className="display display--xl">Leve o jogo <em>para casa.</em></h1>
          <form className="busca" role="search" onSubmit={buscar}>
            <Icon name="search" size={22} />
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Qual jogo você procura?" aria-label="Buscar jogo" maxLength={100} />
            <button className="btn btn--red">Buscar</button>
          </form>
          <p className="hero__body">{data ? `São ${data.total.toLocaleString('pt-BR')} jogos no acervo, ${data.disponiveis.toLocaleString('pt-BR')} livres agora.` : 'O acervo da Bodogami para alugar.'} Reserve aqui e retire na Liberdade.</p>
        </div>
      </section>

      <section className="container faixa" aria-label="Atalhos">
        {ATALHOS.map(([nome, qs]) => <Link key={nome} to={`/jogos?${qs}`}>{nome}</Link>)}
      </section>

      <Vitrine titulo={<>Livres <em>agora</em></>} jogos={data?.destaques} link="/jogos?disponiveis=1&ordem=melhor_avaliados" rotulo="Ver os disponíveis" />

      <section className="chamada theme-red">
        <div className="container chamada__inner">
          <h2 className="display">Não sabe <em>qual levar?</em></h2>
          <div>
            <p className="lead">Conte quantas pessoas vão jogar, quanto tempo vocês têm e o clima da noite. A gente indica os jogos certos para a sua mesa.</p>
            <Link className="btn btn--ink" to="/sugestao">Me indica um jogo</Link>
          </div>
        </div>
      </section>

      {!!data?.maisAlugados.length && <Vitrine titulo={<>Os que mais <em>saem</em></>} jogos={data.maisAlugados} link="/jogos?ordem=mais_alugados" rotulo="Ver os mais alugados" />}

      {loja && (
        <section className="container passos">
          <h2 className="display">Como <em>funciona</em></h2>
          <ol>
            <li><h3>Escolha e reserve</h3><p>Monte a sacola com até dez jogos e envie a reserva. Não precisa criar conta nem pagar pelo site.</p></li>
            <li><h3>Retire na loja</h3><p>Combine pelo WhatsApp e busque na {loja.endereco.split('—')[0].trim()}, ou mande um motoboy de sua confiança.</p></li>
            <li><h3>Jogue por {loja.diasPadrao} dias</h3><p>O prazo conta da retirada. Levando {loja.jogosPrazoEstendido} jogos ou mais, ele sobe para {loja.diasEstendido} dias corridos.</p></li>
          </ol>
        </section>
      )}

      {!!planos.data?.length && (
        <section className="theme-dark planos-home">
          <div className="container planos-home__inner">
            <div>
              <h2 className="display">Um mês inteiro <em>trocando de jogo</em></h2>
              <p className="lead">Com a assinatura, você leva jogos do acervo e troca quantas vezes quiser durante o mês.</p>
              <Link className="btn btn--outline" to="/planos">Conhecer os planos</Link>
            </div>
            <ul>{planos.data.map((p) => <li key={p.id}><span>{p.name}</span><small>{p.maxGames === 1 ? '1 jogo por vez' : `${p.maxGames} jogos por vez`}</small><strong>{brl(p.price)}<small>/mês</small></strong></li>)}</ul>
          </div>
        </section>
      )}

      {loja && (
        <section className="container visite">
          <div className="visite__foto"><img src="/img/estante-2.webp" alt="Salão da Bodogami, com mural de torii e estantes de jogos" loading="lazy" /></div>
          <div>
            <h2 className="display">Retire na <em>Liberdade</em></h2>
            <p className="visite__end">{loja.endereco}</p>
            <Horarios texto={loja.horarios} />
            {loja.mapsUrl && <a className="btn btn--outline" href={loja.mapsUrl} target="_blank" rel="noopener">Como chegar</a>}
          </div>
        </section>
      )}
    </>
  );
}

function Vitrine({ titulo, jogos, link, rotulo }: { titulo: React.ReactNode; jogos?: Jogo[]; link: string; rotulo: string }) {
  return (
    <section className="container vitrine">
      <div className="vitrine__topo"><h2 className="display">{titulo}</h2><Link className="link" to={link}>{rotulo}</Link></div>
      <div className="grade">{jogos ? jogos.map((j) => <GameCard key={j.id} jogo={j} />) : Array.from({ length: 4 }, (_, i) => <div key={i} className="card card--carregando" />)}</div>
    </section>
  );
}
