import { Body, Controller, Get, Header, Param, ParseUUIDPipe, Patch, Post, Put, Query } from './nest';
import { Admin } from '@/modules/auth/infrastructure/guards/permissions.guard';
import { ClientesService } from '@/modules/clientes/application/use-cases/clientes.service';
import { AlugueisService } from '@/modules/locacoes/application/use-cases/alugueis.service';
import { PedidosService } from '@/modules/locacoes/application/use-cases/pedidos.service';
import { PlanosService } from '@/modules/planos/application/use-cases/planos.service';
import { RelatoriosService } from '@/modules/relatorios/application/use-cases/relatorios.service';
import { LojaService } from '@/modules/loja/application/use-cases/loja.service';
import {
  AlugueisQuery, AluguelDto, AluguelUpdateDto, AssinaturaDto, AssinaturasQuery, ClienteDto, ClientesQuery, DevolverDto, LojaDto, PedidosQuery, PlanoDto, RenovarDto,
} from '@/runtimes/api/dto';

const CSV = 'text/csv; charset=utf-8';

@Controller('admin/relatorios')
@Admin('dashboard')
export class RelatoriosController {
  constructor(private readonly relatorios: RelatoriosService) {}
  @Get('dashboard') dashboard() { return this.relatorios.dashboard(); }
  @Get('estatisticas') estatisticas() { return this.relatorios.estatisticas(); }
}

@Controller('admin/clientes')
@Admin('clientes')
export class ClientesController {
  constructor(private readonly clientes: ClientesService) {}
  @Get() @Admin('clientes', 'locacoes', 'planos') listar(@Query() q: ClientesQuery) { return this.clientes.listar(q); }
  @Get('contagens') contagens() { return this.clientes.contagens(); }
  @Get('exportar') @Header('Content-Type', CSV) exportar(@Query() q: ClientesQuery) { return this.clientes.exportar(q); }
  @Get(':id') @Admin('clientes', 'locacoes') detalhe(@Param('id', ParseUUIDPipe) id: string) { return this.clientes.detalhe(id); }
  @Post() @Admin('clientes', 'locacoes') criar(@Body() b: ClienteDto) { return this.clientes.salvar(null, b); }
  @Put(':id') editar(@Param('id', ParseUUIDPipe) id: string, @Body() b: ClienteDto) { return this.clientes.salvar(id, b); }
}

@Controller('admin/pedidos')
@Admin('locacoes')
export class PedidosController {
  constructor(private readonly pedidos: PedidosService) {}
  @Get() listar(@Query() q: PedidosQuery) { return this.pedidos.listar(q); }
  @Post(':id/confirmar') confirmar(@Param('id', ParseUUIDPipe) id: string) { return this.pedidos.confirmar(id); }
  @Post(':id/retirar') retirar(@Param('id', ParseUUIDPipe) id: string) { return this.pedidos.retirar(id); }
  @Post(':id/cancelar') cancelar(@Param('id', ParseUUIDPipe) id: string) { return this.pedidos.cancelar(id); }
}

@Controller('admin/alugueis')
@Admin('locacoes')
export class AlugueisController {
  constructor(private readonly alugueis: AlugueisService) {}
  @Get() listar(@Query() q: AlugueisQuery) { return this.alugueis.listar(q); }
  @Get('contagens') contagens() { return this.alugueis.contagens(); }
  @Get('exportar') @Header('Content-Type', CSV) exportar(@Query() q: AlugueisQuery) { return this.alugueis.exportar(q); }
  @Post() criar(@Body() b: AluguelDto) { return this.alugueis.criar(b); }
  @Post('devolver') devolver(@Body() b: DevolverDto) { return this.alugueis.devolver(b.ids, b.destino); }
  @Post(':id/renovar') renovar(@Param('id', ParseUUIDPipe) id: string, @Body() b: RenovarDto) { return this.alugueis.renovar(id, b.days); }
  @Patch(':id') editar(@Param('id', ParseUUIDPipe) id: string, @Body() b: AluguelUpdateDto) { return this.alugueis.editar(id, b); }
}

@Controller('admin/planos')
@Admin('planos')
export class PlanosController {
  constructor(private readonly planos: PlanosService) {}
  @Get() listar() { return this.planos.listar(); }
  @Post() criar(@Body() b: PlanoDto) { return this.planos.salvar(null, b); }
  @Get('assinaturas') assinaturas(@Query() q: AssinaturasQuery) { return this.planos.assinaturas(q); }
  @Post('assinaturas') assinar(@Body() b: AssinaturaDto) { return this.planos.assinar(b); }
  @Post('assinaturas/:id/cancelar') cancelar(@Param('id', ParseUUIDPipe) id: string) { return this.planos.cancelar(id); }
  @Put(':id') editar(@Param('id', ParseUUIDPipe) id: string, @Body() b: PlanoDto) { return this.planos.salvar(id, b); }
}

@Controller('admin/loja')
@Admin('configuracoes')
export class LojaController {
  constructor(private readonly loja: LojaService) {}
  @Put() salvar(@Body() b: LojaDto) { return this.loja.save(b); }
}
