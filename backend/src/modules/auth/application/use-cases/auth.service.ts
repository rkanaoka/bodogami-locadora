import { timingSafeEqual, createHash } from 'crypto';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { User } from '@prisma/client';
import { PrismaService } from '@/shared/infrastructure/database/prisma.service';
import { FirebaseAdminProvider } from '@/modules/auth/infrastructure/firebase-admin.provider';
import { MASTER_ADMIN_EMAIL, PERMISSION_GROUPS } from '@/modules/auth/domain/permission-groups';

const sha = (text: string) => createHash('sha256').update(text).digest();

export function toSafeUser(user: User) {
  return {
    id: user.id, name: user.name, email: user.email, role: user.role,
    permissions: user.role === 'ADMIN' ? [...PERMISSION_GROUPS] : user.adminPermissions,
  };
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly firebase: FirebaseAdminProvider,
  ) {}

  private issueToken(user: User) {
    return { token: this.jwt.sign({ sub: user.id }), user: toSafeUser(user) };
  }

  /** Acesso de emergência com o usuário fixo "admin". Sem ADMIN_PASSWORD no ambiente, fica desligado. */
  async loginWithPassword(username: string, password: string) {
    const expected = process.env.ADMIN_PASSWORD;
    if (!expected || username !== 'admin' || !timingSafeEqual(sha(password), sha(expected))) {
      throw new UnauthorizedException('Usuário ou senha inválidos.');
    }
    const admin = await this.prisma.user.upsert({
      where: { email: MASTER_ADMIN_EMAIL },
      create: { name: 'Administrador', email: MASTER_ADMIN_EMAIL, role: 'ADMIN' },
      update: {},
    });
    return this.issueToken(admin);
  }

  async loginWithFirebase(idToken: string) {
    const decoded = await this.firebase.verifyIdToken(idToken);
    const email = decoded.email?.toLowerCase();
    if (!email || decoded.email_verified !== true) {
      throw new UnauthorizedException('Conta Google sem e-mail verificado.');
    }

    let user = await this.prisma.user.findUnique({ where: { firebaseUid: decoded.uid } });
    if (!user) {
      const invited = await this.prisma.user.findUnique({ where: { email } });
      if (invited?.firebaseUid) throw new UnauthorizedException('Este e-mail está vinculado a outra conta Google.');
      user = invited
        ? await this.prisma.user.update({ where: { id: invited.id }, data: { firebaseUid: decoded.uid } })
        : await this.prisma.user.create({
            data: { name: (decoded.name ?? email).slice(0, 100), email, firebaseUid: decoded.uid, active: false },
          });
    }

    // Donos da loja (ADMIN_EMAILS) entram como administradores já no primeiro acesso.
    const owners = (process.env.ADMIN_EMAILS ?? '').toLowerCase().split(',').map((e) => e.trim()).filter(Boolean);
    if (owners.includes(email) && (user.role !== 'ADMIN' || !user.active)) {
      user = await this.prisma.user.update({ where: { id: user.id }, data: { role: 'ADMIN', active: true } });
    }

    const hasAccess = user.active && (user.role === 'ADMIN' || user.adminPermissions.length > 0);
    return hasAccess ? this.issueToken(user) : { pending: true as const };
  }
}
