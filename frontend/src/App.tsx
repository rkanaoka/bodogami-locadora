import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { SiteProvider } from '@/store/SiteContext';
import SiteLayout from '@/pages/site/Layout';
import Home from '@/pages/site/Home';
import Catalogo from '@/pages/site/Catalogo';
import Jogo from '@/pages/site/Jogo';
import { Favoritos, NaoEncontrado, Planos } from '@/pages/site/Paginas';
import Sugestao from '@/pages/site/Sugestao';
import { PedidoStatus, Sacola } from '@/pages/site/Reserva';

// O painel (e o Firebase) só é baixado por quem abre /admin.
const Admin = lazy(() => import('@/pages/admin'));

export default function App() {
  return (
    <Routes>
      <Route path="/admin/*" element={<Suspense fallback={null}><Admin /></Suspense>} />
      <Route element={<SiteProvider><SiteLayout /></SiteProvider>}>
        <Route index element={<Home />} />
        <Route path="jogos" element={<Catalogo />} />
        <Route path="jogos/:slug" element={<Jogo />} />
        <Route path="planos" element={<Planos />} />
        <Route path="sugestao" element={<Sugestao />} />
        <Route path="favoritos" element={<Favoritos />} />
        <Route path="sacola" element={<Sacola />} />
        <Route path="pedido/:token" element={<PedidoStatus />} />
        <Route path="*" element={<NaoEncontrado />} />
      </Route>
    </Routes>
  );
}
