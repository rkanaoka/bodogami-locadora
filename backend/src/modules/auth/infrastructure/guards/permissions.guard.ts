import { applyDecorators, CanActivate, createParamDecorator, ExecutionContext, ForbiddenException, Injectable, SetMetadata, UseGuards } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PermissionGroup } from '@/modules/auth/domain/permission-groups';
import { CurrentUserData, JwtAuthGuard } from './jwt-auth.guard';

const PERMISSION_KEY = 'requiredPermission';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<string[]>(PERMISSION_KEY, [ctx.getHandler(), ctx.getClass()]);
    const user: CurrentUserData = ctx.switchToHttp().getRequest().user;
    if (user.role === 'ADMIN' || required?.some((p) => user.permissions.includes(p))) return true;
    throw new ForbiddenException('Sem permissão para acessar este recurso.');
  }
}

/** Exige login e ao menos uma das permissões. `Admin()` sem argumentos aceita só administradores. */
export const Admin = (...permissions: PermissionGroup[]) =>
  applyDecorators(SetMetadata(PERMISSION_KEY, permissions), UseGuards(JwtAuthGuard, PermissionsGuard));

export const CurrentUser = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): CurrentUserData => ctx.switchToHttp().getRequest().user,
);
