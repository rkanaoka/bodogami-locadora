import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, RouteConfig } from './nest';
import { UseGuards } from '@nestjs/common';
import { AuthService } from '@/modules/auth/application/use-cases/auth.service';
import { UsersService } from '@/modules/auth/application/use-cases/users.service';
import { CurrentUserData, JwtAuthGuard } from '@/modules/auth/infrastructure/guards/jwt-auth.guard';
import { Admin, CurrentUser } from '@/modules/auth/infrastructure/guards/permissions.guard';
import { FirebaseDto, LoginDto, UserCreateDto, UserUpdateDto } from '@/runtimes/api/dto';

const limite = { rateLimit: { max: 10, timeWindow: '5 minutes' } };

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('login') @RouteConfig(limite)
  login(@Body() b: LoginDto) { return this.auth.loginWithPassword(b.username, b.password); }

  @Post('firebase') @RouteConfig(limite)
  firebase(@Body() b: FirebaseDto) { return this.auth.loginWithFirebase(b.idToken); }

  @Get('me') @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: CurrentUserData) { return user; }
}

@Controller('admin/usuarios')
@Admin()
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get() list() { return this.users.list(); }
  @Post() create(@Body() b: UserCreateDto) { return this.users.create(b); }
  @Patch(':id') update(@Param('id', ParseUUIDPipe) id: string, @Body() b: UserUpdateDto, @CurrentUser() me: CurrentUserData) {
    return this.users.update(id, b, me.id);
  }
}
