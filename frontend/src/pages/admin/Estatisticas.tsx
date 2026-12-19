import { useState } from 'react';
import { get } from '@/services/api';
import { brl } from '@/services/format';
import { useFetch } from '@/services/hooks';

interface Mes { mes: string; alugueis: number; receita: number }
interface Item { id: string; name: string; alugueis: number }
interface Dados { meses: Mes[]; jogos: Item[]; clientes: Item[]; categorias: Item[] }
const nomeMes = (m: string, longo = false) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC', month: longo ? 'long' : 'short', year: longo ? 'numeric' : undefined }).replace('.', '');

export default function Estatisticas() {
  const { data: d, error } = useFetch(() => get<Dados>('/admin/relatorios/estatisticas'), []);
  if (error) return <p className="nota nota--erro">{error.message}</p>;
  if (!d) return <p className="fraco">Carregando…</p>;
  return (
    <>
      <header className="titulo"><div><h1>Estatísticas</h1><p className="fraco">Últimos 12 meses, contando o mês atual</p></div></header>
      <div className="duas">
        <Colunas titulo="Aluguéis por mês" meses={d.meses} valor={(m) => m.alugueis} formato={(v) => v.toLocaleString('pt-BR')} />
        <Colunas titulo="Receita por mês" meses={d.meses} valor={(m) => m.receita} formato={brl} />
        <Ranking titulo="Jogos mais alugados" itens={d.jogos} />
        <Ranking titulo="Clientes que mais alugam" itens={d.clientes} />
        <Ranking titulo="Aluguéis por categoria" itens={d.categorias} />
      </div>
    </>
  );
}

/** Passo "redondo" para o eixo: 1, 2 ou 5 vezes uma potência de dez. */
function teto(max: number) {
  if (max <= 4) return 4;
  const base = 10 ** Math.floor(Math.log10(max / 4));
  const passo = [1, 2, 5, 10].map((n) => n * base).find((p) => p * 4 >= max)!;
  return passo * 4;
}

function Colunas({ titulo, meses, valor, formato }: { titulo: string; meses: Mes[]; valor: (m: Mes) => number; formato: (v: number) => string }) {
  const [foco, setFoco] = useState<number | null>(null);
  const [tabela, setTabela] = useState(false);
  const max = teto(Math.max(...meses.map(valor)));
  return (
    <section className="painel grafico"><header><h2>{titulo}</h2><button className="lnk" onClick={() => setTabela(!tabela)}>{tabela ? 'Ver gráfico' : 'Ver tabela'}</button></header>
      {tabela ? <table className="mini"><tbody>{meses.map((m) => <tr key={m.mes}><th>{nomeMes(m.mes, true)}</th><td>{formato(valor(m))}</td></tr>)}</tbody></table> : (
        <div className="colunas" onMouseLeave={() => setFoco(null)}>
          {[1, 0.5, 0].map((f) => <div key={f} className="colunas__grade" style={{ bottom: `calc(24px + (100% - 24px) * ${f})` }}><span>{formato(max * f)}</span></div>)}
          <div className="colunas__area">{meses.map((m, i) => (
            <button key={m.mes} aria-label={`${nomeMes(m.mes, true)}: ${formato(valor(m))}`} onMouseEnter={() => setFoco(i)} onFocus={() => setFoco(i)} onBlur={() => setFoco(null)}>
              <span className="colunas__trilho"><i style={{ height: `${(valor(m) / max) * 100}%` }} /></span><span className="colunas__mes">{nomeMes(m.mes)}</span>
              {foco === i && <span className={`dica${i > 8 ? ' dica--esq' : ''}`}><b>{formato(valor(m))}</b>{nomeMes(m.mes, true)}</span>}
            </button>))}</div>
        </div>)}
    </section>
  );
}

function Ranking({ titulo, itens }: { titulo: string; itens: Item[] }) {
  const max = Math.max(1, ...itens.map((i) => i.alugueis));
  return <section className="painel grafico"><header><h2>{titulo}</h2></header>
    {itens.length ? <ol className="ranking">{itens.map((i) => <li key={i.id}><span title={i.name}>{i.name}</span><i><i style={{ width: `${(i.alugueis / max) * 100}%` }} /></i><b>{i.alugueis}</b></li>)}</ol> : <p className="vazio-adm">Ainda não há aluguéis no período.</p>}</section>;
}
