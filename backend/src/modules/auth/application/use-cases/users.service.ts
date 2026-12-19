import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@/shared/infrastructure/database/prisma.service';
import { MASTER_ADMIN_EMAIL } from '@/modules/auth/domain/permission-groups';

export interface UserInput { name: string; email: string; active: boolean; role: 'ADMIN' | 'STAFF'; adminPermissions: string[] }

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  list() {
    return this.prisma.user.findMany({ orderBy: { createdAt: 'asc' } });
  }

  /** Pré-cadastro: a pessoa entra depois com a conta Google deste e-mail. */
  async create(input: UserInput) {
    const email = input.email.trim().toLowerCase();
    if (await this.prisma.user.findUnique({ where: { email } })) {
      throw new ConflictException('Já existe um usuário com este e-mail.');
    }
    return this.prisma.user.create({ data: { ...input, name: input.name.trim(), email } });
  }

  async update(id: string, input: Partial<Omit<UserInput, 'email'>>, currentUserId: string) {
    const target = await this.prisma.user.findUnique({ where: { id } });
    if (!target) throw new NotFoundException('Usuário não encontrado.');
    if (target.email === MASTER_ADMIN_EMAIL) throw new BadRequestException('Não é possível editar o usuário mestre.');
    if (id === currentUserId && (input.active === false || input.role === 'STAFF')) {
      throw new BadRequestException('Você não pode remover o seu próprio acesso.');
    }
    return this.prisma.user.update({ where: { id }, data: input });
  }
}
