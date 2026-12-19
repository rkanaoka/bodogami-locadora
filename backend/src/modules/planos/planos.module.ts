import { Module } from '@nestjs/common';
import { PlanosController } from '@/runtimes/api/controllers/admin.controllers';
import { PlanosService } from './application/use-cases/planos.service';

@Module({ controllers: [PlanosController], providers: [PlanosService], exports: [PlanosService] })
export class PlanosModule {}
