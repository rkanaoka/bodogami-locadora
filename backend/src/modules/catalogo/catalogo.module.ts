import { Module } from '@nestjs/common';
import { AcervoController } from '@/runtimes/api/controllers/acervo.controller';
import { AcervoService } from './application/use-cases/acervo.service';
import { CatalogoService } from './application/use-cases/catalogo.service';

@Module({ controllers: [AcervoController], providers: [CatalogoService, AcervoService], exports: [CatalogoService] })
export class CatalogoModule {}
