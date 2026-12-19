import { useState } from 'react';
import { Icon } from '@/components/Icon';
import { AuthUser, get, Loja, patch, post, put } from '@/services/api';
import { brl, plural } from '@/services/format';
import { useFetch } from '@/services/hooks';
import type { Categoria } from './Boardgames';
import { Formulario, Modal, num, Selo, txt, useAcao } from './ui';

export function Categorias() {
  const { data, error, reload } = useFetch(() => get<Categoria[]>('/admin/categorias'), []);
  const [editar, setEditar] = useState<Categoria | 'nova' | null>(null);
  const { rodar, ocupado } = useAcao();
  const c = editar && editar !== 'nova' ? editar : undefined;
  return (
    <section className="painel painel--tela">
      <header className="ferramentas"><div><h1>Categorias e preços</h1><p className="fraco">O preço da categoria vale para todas as cópias dela, no site e no balcão. Aluguéis já feitos não mudam.</p></div><button className="b b--forte" onClick={() => setEditar('nova')}><Icon name="plus" size={16} /> Nova categoria</button></header>
      {error && <p className="nota nota--erro">{error.message}</p>}
      <div className="tabela"><table><thead><tr><th>Categoria</th><th>Preço</th><th>Cópias</th><th>Situação</th><th /></tr></thead><tbody>
        {data?.map((k) => <tr key={k.id}><td><strong>{k.name}</strong></td><td>{brl(k.price)}</td><td>{k._count?.copies}</td><td>{k.active ? <Selo tom="verde">Ativa</Selo> : <Selo tom="cinza">Oculta</Selo>}</td><td className="col-acoes"><button className="b b--p" onClick={() => setEditar(k)}>Editar</button></td></tr>)}
      </tbody></table></div>
      {editar && <Modal titulo={c?.name ?? 'Nova categoria'} onClose={() => setEditar(null)}>
        <Formulario ocupado={ocupado} onSubmit={async (f) => {
          const body = { name: txt(f, 'name'), price: num(f, 'price'), sortOrder: num(f, 'sortOrder') ?? 0, active: f.has('active') };
          if (await rodar(() => (c ? put(`/admin/categorias/${c.id}`, body) : post('/admin/categorias', body)), 'Categoria salva.')) { setEditar(null); reload(); }
        }}>
          <label className="c">Nome<input name="name" required defaultValue={c?.name} maxLength={80} autoFocus /></label>
          <div className="par"><label className="c">Preço (R$)<input name="price" type="number" step="0.01" min={0} required defaultValue={c?.price} /></label><label className="c">Ordem<input name="sortOrder" type="number" defaultValue={c?.sortOrder ?? (data?.length ?? 0) + 1} /></label></div>
          <label className="ck"><input type="checkbox" name="active" defaultChecked={c?.active ?? true} /> Mostrar nos filtros do site</label>
        </Formulario></Modal>}
    </section>
  );
}

const CAMPOS: [titulo: string, campos: [keyof Loja, string, ('area' | 'num')?][]][] = [
  ['Regras do aluguel', [['diasPadrao', 'Prazo padrão (dias)', 'num'], ['jogosPrazoEstendido', 'Jogos para estender o prazo', 'num'], ['diasEstendido', 'Prazo estendido (dias)', 'num'], ['diasPlano', 'Prazo dos jogos do plano (dias)', 'num']]],
  ['Contato', [['whatsapp', 'WhatsApp (só números, com 55 e DDD)'], ['telefone', 'Telefone exibido'], ['email', 'E-mail'], ['endereco', 'Endereço'], ['horarios', 'Horários, um por linha: "Seg. a Qui. | 11:00 às 22:00"', 'area'], ['aviso', 'Aviso no topo do site (deixe vazio para esconder)']]],
  ['Links', [['mapsUrl', 'Google Maps'], ['siteUrl', 'Site do restaurante'], ['instagram', 'Instagram'], ['facebook', 'Facebook'], ['youtube', 'YouTube']]],
  ['Empresa', [['nome', 'Nome da loja'], ['razaoSocial', 'Razão social'], ['cnpj', 'CNPJ']]],
];
export function LojaConfig() {
  const { data, error, reload } = useFetch(() => get<Loja>('/public/loja'), []);
  const { rodar, ocupado } = useAcao();
  if (error) return <p className="nota nota--erro">{error.message}</p>;
  if (!data) return <p className="fraco">Carregando…</p>;
  return (
    <section className="painel painel--tela painel--estreito"><header className="ferramentas"><h1>Dados da loja</h1></header>
      <Formulario ocupado={ocupado} onSubmit={async (f) => { if (await rodar(() => put('/admin/loja', Object.fromEntries(CAMPOS.flatMap(([, c]) => c).map(([k, , t]) => [k, t === 'num' ? num(f, k) : txt(f, k)]))), 'Dados salvos. O site já está atualizado.')) reload(); }}>
        {CAMPOS.map(([titulo, campos]) => <fieldset key={titulo}><legend>{titulo}</legend><div className="par">{campos.map(([k, rotulo, t]) => <label key={k} className="c">{rotulo}{t === 'area' ? <textarea name={k} rows={4} defaultValue={String(data[k])} /> : <input name={k} type={t === 'num' ? 'number' : 'text'} min={1} required={t === 'num' || k === 'whatsapp' || k === 'nome' || k === 'email'} defaultValue={String(data[k])} />}</label>)}</div></fieldset>)}
      </Formulario></section>
  );
}

const PERMISSOES: [string, string][] = [['dashboard', 'Dashboard e estatísticas'], ['locacoes', 'Pedidos e aluguéis'], ['clientes', 'Clientes'], ['acervo', 'Boardgames e preços'], ['planos', 'Planos e assinaturas'], ['configuracoes', 'Dados da loja']];
type Usuario = Omit<AuthUser, 'permissions'> & { active: boolean; adminPermissions: string[]; firebaseUid: string | null };
export function Usuarios() {
  const { data, error, reload } = useFetch(() => get<Usuario[]>('/admin/usuarios'), []);
  const [editar, setEditar] = useState<Usuario | 'novo' | null>(null);
  const { rodar, ocupado } = useAcao();
  const u = editar && editar !== 'novo' ? editar : undefined;
  return (
    <section className="painel painel--tela">
      <header className="ferramentas"><div><h1>Usuários</h1><p className="fraco">Cada pessoa entra com a conta Google do e-mail cadastrado aqui.</p></div><button className="b b--forte" onClick={() => setEditar('novo')}><Icon name="plus" size={16} /> Novo usuário</button></header>
      {error && <p className="nota nota--erro">{error.message}</p>}
      <div className="tabela"><table><thead><tr><th>Nome</th><th>E-mail</th><th>Acesso</th><th>Situação</th><th /></tr></thead><tbody>
        {data?.map((x) => <tr key={x.id}><td><strong>{x.name}</strong></td><td>{x.email}</td><td>{x.role === 'ADMIN' ? 'Administrador' : x.adminPermissions.length ? plural(x.adminPermissions.length, 'área', 'áreas') : 'Nenhum'}</td>
          <td>{!x.active ? <Selo tom="ambar">{x.firebaseUid ? 'Aguardando liberação' : 'Desativado'}</Selo> : <Selo tom="verde">{x.firebaseUid || x.role === 'ADMIN' ? 'Ativo' : 'Convidado'}</Selo>}</td><td className="col-acoes"><button className="b b--p" onClick={() => setEditar(x)}>Editar</button></td></tr>)}
      </tbody></table></div>
      {editar && <Modal titulo={u?.name ?? 'Novo usuário'} onClose={() => setEditar(null)}>
        <Formulario ocupado={ocupado} onSubmit={async (f) => {
          const body = { name: txt(f, 'name'), role: f.has('admin') ? 'ADMIN' : 'STAFF', active: f.has('active'), adminPermissions: f.getAll('perm') };
          if (await rodar(() => (u ? patch(`/admin/usuarios/${u.id}`, body) : post('/admin/usuarios', { ...body, email: txt(f, 'email') })), 'Usuário salvo.')) { setEditar(null); reload(); }
        }}>
          <label className="c">Nome<input name="name" required defaultValue={u?.name} maxLength={100} /></label>
          <label className="c">E-mail da conta Google<input name="email" type="email" required defaultValue={u?.email} disabled={!!u} /></label>
          <fieldset className="opcoes"><legend>Pode acessar</legend>{PERMISSOES.map(([k, l]) => <label key={k} className="ck"><input type="checkbox" name="perm" value={k} defaultChecked={u?.adminPermissions.includes(k)} /> {l}</label>)}</fieldset>
          <label className="ck"><input type="checkbox" name="admin" defaultChecked={u?.role === 'ADMIN'} /> Administrador: acessa tudo e gerencia usuários</label>
          <label className="ck"><input type="checkbox" name="active" defaultChecked={u?.active ?? true} /> Acesso liberado</label>
        </Formulario></Modal>}
    </section>
  );
}
