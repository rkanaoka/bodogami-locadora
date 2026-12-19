import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from '@/shared/infrastructure/database/prisma.module';
import { AuthModule } from '@/modules/auth/auth.module';
import { CatalogoModule } from '@/modules/catalogo/catalogo.module';
import { ClientesModule } from '@/modules/clientes/clientes.module';
import { LocacoesModule } from '@/modules/locacoes/locacoes.module';
import { LojaModule } from '@/modules/loja/loja.module';
import { PlanosModule } from '@/modules/planos/planos.module';
import { RelatoriosModule } from '@/modules/relatorios/relatorios.module';
import { PublicController, SistemaController } from './controllers/public.controller';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: '.env' }),
    PrismaModule, AuthModule, LojaModule, CatalogoModule, PlanosModule, ClientesModule, LocacoesModule, RelatoriosModule,
  ],
  controllers: [PublicController, SistemaController],
})
export class AppModule {}
