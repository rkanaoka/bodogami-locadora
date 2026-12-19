import { Module } from '@nestjs/common';
import { AlugueisController, PedidosController } from '@/runtimes/api/controllers/admin.controllers';
import { CatalogoModule } from '@/modules/catalogo/catalogo.module';
import { LojaModule } from '@/modules/loja/loja.module';
import { PlanosModule } from '@/modules/planos/planos.module';
import { AlugueisService } from './application/use-cases/alugueis.service';
import { PedidosService } from './application/use-cases/pedidos.service';

@Module({
  imports: [CatalogoModule, LojaModule, PlanosModule],
  controllers: [PedidosController, AlugueisController],
  providers: [PedidosService, AlugueisService],
  exports: [PedidosService],
})
export class LocacoesModule {}
