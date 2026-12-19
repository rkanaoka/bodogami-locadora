import { Module } from '@nestjs/common';
import { ClientesController } from '@/runtimes/api/controllers/admin.controllers';
import { PlanosModule } from '@/modules/planos/planos.module';
import { ClientesService } from './application/use-cases/clientes.service';

@Module({ imports: [PlanosModule], controllers: [ClientesController], providers: [ClientesService] })
export class ClientesModule {}
