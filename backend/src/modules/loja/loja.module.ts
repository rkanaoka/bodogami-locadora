import { Module } from '@nestjs/common';
import { LojaController } from '@/runtimes/api/controllers/admin.controllers';
import { LojaService } from './application/use-cases/loja.service';

@Module({ controllers: [LojaController], providers: [LojaService], exports: [LojaService] })
export class LojaModule {}
