import { BadRequestException, Body, Controller, Get, Header, Param, Post, Query, RouteConfig } from './nest';
import { CatalogoService } from '@/modules/catalogo/application/use-cases/catalogo.service';
import { LojaService } from '@/modules/loja/application/use-cases/loja.service';
import { PedidosService } from '@/modules/locacoes/application/use-cases/pedidos.service';
import { PlanosService } from '@/modules/planos/application/use-cases/planos.service';
import { CatalogoQuery, IdsQuery, NovoPedidoDto, SugestaoQuery } from '@/runtimes/api/dto';

@Controller('public')
export class PublicController {
  constructor(
    private readonly catalogo: CatalogoService, private readonly loja: LojaService,
    private readonly pedidos: PedidosService, private readonly planos: PlanosService,
  ) {}

  @Get('loja') getLoja() { return this.loja.get(); }
  @Get('inicio') inicio() { return this.catalogo.inicio(); }
  @Get('filtros') filtros() { return this.catalogo.filtros(); }
  @Get('planos') listarPlanos() { return this.planos.publicos(); }
  @Get('jogos') jogos(@Query() { page, ...f }: CatalogoQuery) { return this.catalogo.listar(f, page, 24); }
  @Get('jogos-por-id') porIds(@Query() q: IdsQuery) { return this.catalogo.porIds(q.ids); }
  @Get('jogos/:slug') jogo(@Param('slug') slug: string) { return this.catalogo.detalhe(slug); }
  @Get('sugestoes') sugestoes(@Query() q: SugestaoQuery) { return this.catalogo.sugestoes(q); }

  @Post('pedidos')
  @RouteConfig({ rateLimit: { max: 6, timeWindow: '10 minutes' } })
  criar(@Body() { website, ...dto }: NovoPedidoDto) {
    if (website) throw new BadRequestException('Não foi possível enviar a reserva.');
    return this.pedidos.criar(dto);
  }
  @Get('pedidos/:token') pedido(@Param('token') token: string) { return this.pedidos.acompanhar(token); }
}

@Controller()
export class SistemaController {
  constructor(private readonly catalogo: CatalogoService) {}

  @Get('health') health() { return { ok: true }; }

  @Get('sitemap.xml')
  @Header('Content-Type', 'application/xml; charset=utf-8')
  async sitemap() {
    const base = (process.env.SITE_URL ?? 'https://locadora.bodogami.tech').replace(/\/$/, '');
    const paths = ['/', '/jogos', '/planos', '/sugestao', ...(await this.catalogo.slugs()).map((s) => `/jogos/${s}`)];
    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map((p) => `<url><loc>${base}${p}</loc></url>`).join('\n')}\n</urlset>`;
  }
}
