import { useEffect, useState } from 'react';
import { Link, Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { Icon } from '@/components/Icon';
import { iniciais } from '@/services/format';
import { AuthProvider, useAuth } from '@/store/AuthContext';
import Alugueis from './Alugueis';
import Boardgames from './Boardgames';
import Clientes from './Clientes';
import { Categorias, LojaConfig, Usuarios } from './Configuracoes';
import Dashboard from './Dashboard';
import Estatisticas from './Estatisticas';
import Login from './Login';
import Pedidos from './Pedidos';
import Planos from './Planos';
import { ToastProvider } from './ui';
import '@/styles/admin.css';

const TELAS = [
  { path: 'dashboard', label: 'Dashboard', perm: 'dashboard', el: <Dashboard /> },
  { path: 'estatisticas', label: 'Estatísticas', perm: 'dashboard', el: <Estatisticas /> },
  { path: 'clientes', label: 'Clientes', perm: 'clientes', el: <Clientes /> },
  { path: 'boardgames', label: 'Boardgames', perm: 'acervo', el: <Boardgames /> },
  { path: 'pedidos', label: 'Pedidos', perm: 'locacoes', el: <Pedidos /> },
  { path: 'alugueis', label: 'Aluguéis', perm: 'locacoes', el: <Alugueis /> },
  { path: 'assinaturas', label: 'Assinaturas de Plano', perm: 'planos', el: <Planos /> },
  { path: 'categorias', label: 'Categorias e preços', perm: 'acervo', el: <Categorias />, menu: true },
  { path: 'configuracoes', label: 'Dados da loja', perm: 'configuracoes', el: <LojaConfig />, menu: true },
  { path: 'usuarios', label: 'Usuários', perm: 'ADMIN', el: <Usuarios />, menu: true },
];

export default function Admin() {
  const [tema, setTema] = useState(() => localStorage.getItem('locadora_tema') ?? 'escuro');
  useEffect(() => { localStorage.setItem('locadora_tema', tema); }, [tema]);
  useEffect(() => { document.title = 'Admin · Bodogami Locadora'; }, []);
  return (
    <div className={`adm adm--${tema}`}>
      <AuthProvider><ToastProvider><Painel tema={tema} trocarTema={() => setTema(tema === 'escuro' ? 'claro' : 'escuro')} /></ToastProvider></AuthProvider>
    </div>
  );
}

function Painel({ tema, trocarTema }: { tema: string; trocarTema: () => void }) {
  const { user, loading, logout, pode } = useAuth();
  const [menu, setMenu] = useState(false);
  const [nav, setNav] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => { setMenu(false); setNav(false); }, [pathname]);

  if (loading) return null;
  if (!user) return <Login />;
  const telas = TELAS.filter((t) => pode(t.perm));
  return (
    <>
      <header className="adm-topo">
        <button className="ibtn adm-topo__menu" aria-label="Menu" aria-expanded={nav} onClick={() => setNav(!nav)}><Icon name={nav ? 'x' : 'menu'} /></button>
        <Link to="/admin" className="adm-topo__marca"><img src="/img/logo.webp" alt="Bodogami" /></Link>
        <nav className={nav ? 'is-aberto' : ''} aria-label="Principal">{telas.filter((t) => !t.menu).map((t) => <NavLink key={t.path} to={`/admin/${t.path}`}>{t.label}</NavLink>)}</nav>
        <div className="adm-topo__acoes">
          <button className="ibtn" aria-label={tema === 'escuro' ? 'Usar tema claro' : 'Usar tema escuro'} onClick={trocarTema}><Icon name={tema === 'escuro' ? 'sun' : 'moon'} /></button>
          <div className="adm-conta" onKeyDown={(e) => e.key === 'Escape' && setMenu(false)}>
            <button className="avatar" aria-label="Sua conta" aria-expanded={menu} onClick={() => setMenu(!menu)}>{iniciais(user.name)}</button>
            {menu && <>
              <div className="adm-fundo" onClick={() => setMenu(false)} />
              <div className="adm-menu">
                <p><strong>{user.name}</strong><br />{user.email}</p>
                {telas.filter((t) => t.menu).map((t) => <Link key={t.path} to={`/admin/${t.path}`}>{t.label}</Link>)}
                <a href="/" target="_blank" rel="noopener">Abrir o site</a>
                <button onClick={logout}><Icon name="logout" size={16} /> Sair</button>
              </div>
            </>}
          </div>
        </div>
      </header>
      <main className="adm-corpo">
        <Routes>
          {telas.map((t) => <Route key={t.path} path={t.path} element={t.el} />)}
          <Route path="*" element={telas.length ? <Navigate to={`/admin/${telas[0].path}`} replace /> : <p>Sua conta ainda não tem permissões.</p>} />
        </Routes>
      </main>
    </>
  );
}
