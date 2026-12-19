import { useState } from 'react';
import { Link } from 'react-router-dom';
import GameCard from '@/components/GameCard';
import { get, Jogo } from '@/services/api';
import { useTitle } from '@/services/hooks';

type Opcoes = [valor: string, rotulo: string][];
const PERGUNTAS: { campo: string; titulo: string; opcoes: Opcoes }[] = [
  { campo: 'jogadores', titulo: 'Quantas pessoas vão jogar?', opcoes: [['1', 'Só eu'], ['2', '2'], ['3', '3'], ['4', '4'], ['5', '5'], ['6', '6'], ['7', '7'], ['8', '8 ou mais']] },
  { campo: 'tempo', titulo: 'Quanto tempo vocês têm?', opcoes: [['20', 'Uns 20 minutos'], ['45', 'Até 45 minutos'], ['90', 'Uma hora e meia'], ['', 'A noite toda']] },
  { campo: 'idade', titulo: 'Qual a idade de quem é mais novo?', opcoes: [['6', '6 a 7 anos'], ['8', '8 a 9 anos'], ['10', '10 a 13 anos'], ['', '14 anos ou mais']] },
  { campo: 'complexidade', titulo: 'Quanta regra o grupo aguenta?', opcoes: [['leve', 'Explica em cinco minutos'], ['medio_leve', 'Um pouco de estratégia'], ['medio', 'Pode caprichar'], ['pesado', 'Quanto mais pesado, melhor']] },
  { campo: 'clima', titulo: 'Qual o clima da mesa?', opcoes: [['festa', 'Rir alto'], ['cooperativo', 'Todos no mesmo time'], ['estrategia', 'Pensar bastante'], ['treta', 'Trair os amigos'], ['familia', 'Família reunida']] },
  { campo: 'disponiveis', titulo: 'Quer levar hoje?', opcoes: [['1', 'Sim, só os disponíveis'], ['', 'Posso esperar']] },
];

export default function Sugestao() {
  useTitle('Me indica um jogo');
  const [respostas, setRespostas] = useState<Record<string, string>>({});
  const [passo, setPasso] = useState(0);
  const [jogos, setJogos] = useState<Jogo[] | null>(null);
  const [erro, setErro] = useState('');

  async function responder(campo: string, valor: string) {
    const novas = { ...respostas, [campo]: valor };
    setRespostas(novas);
    setPasso(passo + 1);
    if (passo < PERGUNTAS.length - 1) return;
    setErro('');
    try { setJogos(await get('/public/sugestoes', Object.fromEntries(Object.entries(novas).filter(([, v]) => v)))); }
    catch (e) { setErro((e as Error).message); setPasso(passo); }
  }
  const recomecar = () => { setPasso(0); setRespostas({}); setJogos(null); };

  if (passo >= PERGUNTAS.length) return (
    <div className="container">
      <header className="cabeca"><h1 className="display">{jogos && !jogos.length ? <>Nada <em>por aqui</em></> : <>Para a <em>sua mesa</em></>}</h1>
        {!jogos ? <p className="lead">Olhando as estantes…</p> : !jogos.length
          ? <p className="lead">Nenhum jogo combina com tudo isso. Tente com mais tempo de jogo ou incluindo os que estão alugados.</p> : null}
        <div className="btn-row"><button className="btn" onClick={recomecar}>Responder de novo</button><Link className="btn btn--ink" to="/jogos">Ver o acervo</Link></div></header>
      <div className="grade">{jogos?.map((j) => <GameCard key={j.id} jogo={j} />)}</div>
    </div>
  );

  const p = PERGUNTAS[passo];
  return (
    <div className="container quiz">
      <div className="quiz__barra" role="progressbar" aria-valuemin={1} aria-valuemax={PERGUNTAS.length} aria-valuenow={passo + 1} aria-label="Andamento"><i style={{ width: `${((passo + 1) / PERGUNTAS.length) * 100}%` }} /></div>
      <h1 className="display display--lg">{p.titulo}</h1>
      <div className="quiz__opcoes">{p.opcoes.map(([v, l]) => <button key={l} className={respostas[p.campo] === v ? 'is-on' : ''} onClick={() => responder(p.campo, v)}>{l}</button>)}</div>
      {erro && <p className="notice notice--error">{erro}</p>}
      {passo > 0 && <button className="link" onClick={() => setPasso(passo - 1)}>Voltar</button>}
    </div>
  );
}
