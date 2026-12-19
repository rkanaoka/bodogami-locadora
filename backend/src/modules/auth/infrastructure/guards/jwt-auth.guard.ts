import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '@/shared/infrastructure/database/prisma.service';
import { toSafeUser } from '@/modules/auth/application/use-cases/auth.service';

export type CurrentUserData = ReturnType<typeof toSafeUser>;

/** Relê o usuário a cada chamada: tirar o acesso de alguém vale na hora, não só quando o token expira. */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService, private readonly prisma: PrismaService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest();
    const header: string | undefined = req.headers['authorization'];
    if (!header?.startsWith('Bearer ')) throw new UnauthorizedException('Token ausente.');

    let userId: string;
    try {
      userId = this.jwt.verify<{ sub: string }>(header.slice(7)).sub;
    } catch {
      throw new UnauthorizedException('Sessão expirada. Entre novamente.');
    }
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user?.active) throw new UnauthorizedException('Acesso desativado.');
    req.user = toSafeUser(user);
    return true;
  }
}
