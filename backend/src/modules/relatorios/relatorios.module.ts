import { Module } from '@nestjs/common';
import { RelatoriosController } from '@/runtimes/api/controllers/admin.controllers';
import { RelatoriosService } from './application/use-cases/relatorios.service';

@Module({ controllers: [RelatoriosController], providers: [RelatoriosService] })
export class RelatoriosModule {}
