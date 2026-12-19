import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigationType } from 'react-router-dom';
import { Icon, WhatsIcon } from '@/components/Icon';
import { plural, whats } from '@/services/format';
import { useLoja } from '@/store/SiteContext';
import '@/styles/site.css';

const NAV = [
  { to: '/jogos', label: 'Acervo' },
  { to: '/sugestao', label: 'Me indica um jogo' },
  { to: '/planos', label: 'Planos' },
];

export default function SiteLayout() {
  const { loja, sacola, favoritos } = useLoja();
  const { pathname } = useLocation();
  const navType = useNavigationType();
  const [rolou, setRolou] = useState(false);
  const [menu, setMenu] = useState(false);
  const home = pathname === '/';

  useEffect(() => {
    const onScroll = () => setRolou(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => { setMenu(false); if (navType !== 'POP') window.scrollTo(0, 0); }, [pathname, navType]);

  return (
    <div className="site">
      <a className="skip-link" href="#conteudo">Pular para o conteúdo</a>
      <header className={`site-header${!home || rolou || menu ? ' is-solid' : ''}`}>
        <div className="site-header__inner">
          <Link className="brand" to="/" aria-label="Bodogami Locadora — início">
            <img src="/img/logo.webp" alt="Bodogami" width="180" height="51" />
            <span>Locadora</span>
          </Link>
          <nav className="main-nav" aria-label="Principal">
            {NAV.map((i) => <NavLink key={i.to} to={i.to}>{i.label}</NavLink>)}
          </nav>
          <div className="site-header__actions">
            <Link className="icon-btn icon-btn--fav" to="/favoritos" aria-label={`Favoritos: ${favoritos.length}`}><Icon name="heart" size={21} />{favoritos.length > 0 && <b>{favoritos.length}</b>}</Link>
            <Link className="icon-btn" to="/sacola" aria-label={`Sacola: ${plural(sacola.length, 'jogo', 'jogos')}`}><Icon name="bag" size={21} />{sacola.length > 0 && <b>{sacola.length}</b>}</Link>
            <button className="icon-btn menu-toggle" aria-expanded={menu} aria-label="Menu" onClick={() => setMenu(!menu)}><Icon name={menu ? 'x' : 'menu'} size={24} /></button>
          </div>
        </div>
        {menu && (
          <nav className="mobile-nav" aria-label="Menu">
            {[...NAV, { to: '/favoritos', label: 'Favoritos' }, { to: '/sacola', label: 'Sacola' }].map((i) => <NavLink key={i.to} to={i.to}>{i.label}</NavLink>)}
            {loja && <p>{loja.endereco}<br />{loja.telefone}</p>}
          </nav>
        )}
      </header>

      <main id="conteudo" className={home ? '' : 'page'}>
        {loja?.aviso && !home && <div className="container"><p className="aviso">{loja.aviso}</p></div>}
        <Outlet />
      </main>

      <footer className="site-footer">
        <div className="container site-footer__top">
          <div className="site-footer__brand">
            <img src="/img/logo.webp" alt="Bodogami" width="200" height="57" loading="lazy" />
            <p className="jp" lang="ja">ボードゲーム ・ 神</p>
            <p>Jogos de tabuleiro para levar para casa, do mesmo acervo que você joga nas nossas mesas.</p>
          </div>
          {loja && <>
            <div>
              <h2 className="footer-title">Retirada</h2>
              <p><a href={loja.mapsUrl || undefined} target="_blank" rel="noopener">{loja.endereco}</a></p>
              <p><a href={whats(loja.whatsapp)} target="_blank" rel="noopener">WhatsApp {loja.telefone}</a><br /><a href={`mailto:${loja.email}`}>{loja.email}</a></p>
            </div>
            <div>
              <h2 className="footer-title">Horários</h2>
              <Horarios texto={loja.horarios} />
            </div>
          </>}
          <div>
            <h2 className="footer-title">Navegue</h2>
            <ul className="footer-links">
              {NAV.map((i) => <li key={i.to}><Link to={i.to}>{i.label}</Link></li>)}
              {loja?.siteUrl && <li><a href={loja.siteUrl}>Restaurante Bodogami</a></li>}
              {loja?.instagram && <li><a href={loja.instagram} target="_blank" rel="noopener">Instagram</a></li>}
            </ul>
          </div>
        </div>
        <div className="container site-footer__bottom">
          <p>© {new Date().getFullYear()} {loja?.razaoSocial}{loja?.cnpj && ` · CNPJ ${loja.cnpj}`}</p>
          <Link to="/admin">Área da loja</Link>
        </div>
      </footer>
      {loja?.whatsapp && <a className="wa-float" href={whats(loja.whatsapp)} target="_blank" rel="noopener" aria-label="Falar no WhatsApp"><WhatsIcon size={26} /></a>}
    </div>
  );
}

export function Horarios({ texto }: { texto: string }) {
  return (
    <dl className="hours">
      {texto.split('\n').filter((l) => l.trim()).map((l) => { const [d, h] = l.split('|'); return <div key={l}><dt>{d.trim()}</dt><dd>{h?.trim()}</dd></div>; })}
    </dl>
  );
}
