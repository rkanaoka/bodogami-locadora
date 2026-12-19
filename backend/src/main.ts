import 'reflect-metadata';
import { join, resolve } from 'path';
import { mkdirSync } from 'fs';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { ValidationPipe } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import multipart from '@fastify/multipart';
import rateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import { AppModule } from './runtimes/api/app.module';

// Preços e notas saem da API como número, não como texto.
(Prisma.Decimal.prototype as any).toJSON = function () { return this.toNumber(); };

async function bootstrap() {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET ausente ou curto demais (mínimo de 32 caracteres).');
  }

  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    // Confia no IP repassado só por proxies da rede interna (Traefik → nginx → API).
    new FastifyAdapter({ trustProxy: ['loopback', 'linklocal', 'uniquelocal'], bodyLimit: 1024 * 1024 }),
  );

  await app.register(rateLimit as any, { max: 300, timeWindow: '1 minute' });
  await app.register(multipart as any, { limits: { fileSize: 8 * 1024 * 1024, files: 1 } });

  const uploads = resolve(process.env.UPLOAD_DIR ?? join(process.cwd(), 'uploads'));
  mkdirSync(uploads, { recursive: true });
  await app.register(fastifyStatic as any, { root: uploads, prefix: '/uploads/', maxAge: '30d', index: false });

  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true }));
  app.enableShutdownHooks();

  const port = process.env.PORT ?? 3001;
  await app.listen(port, '0.0.0.0');
  console.log(`🎲 Bodogami Locadora — API em :${port}`);
}

bootstrap();
