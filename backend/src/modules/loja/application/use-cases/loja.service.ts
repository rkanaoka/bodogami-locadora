import { Injectable } from '@nestjs/common';
import { PrismaService } from '@/shared/infrastructure/database/prisma.service';
import { LOJA_DEFAULTS, LojaSettings } from '@/modules/loja/domain/loja-settings';

@Injectable()
export class LojaService {
  constructor(private readonly prisma: PrismaService) {}

  async get(): Promise<LojaSettings> {
    const row = await this.prisma.setting.findUnique({ where: { key: 'loja' } });
    return { ...LOJA_DEFAULTS, ...((row?.value as object) ?? {}) };
  }

  async save(input: Partial<LojaSettings>): Promise<LojaSettings> {
    const value = { ...(await this.get()), ...input };
    await this.prisma.setting.upsert({ where: { key: 'loja' }, create: { key: 'loja', value }, update: { value } });
    return value;
  }
}
