import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AuthController, UsersController } from '@/runtimes/api/controllers/auth.controller';
import { AuthService } from './application/use-cases/auth.service';
import { UsersService } from './application/use-cases/users.service';
import { FirebaseAdminProvider } from './infrastructure/firebase-admin.provider';

@Global()
@Module({
  imports: [
    JwtModule.registerAsync({
      useFactory: () => ({ secret: process.env.JWT_SECRET, signOptions: { expiresIn: (process.env.JWT_EXPIRES_IN ?? '12h') as any } }),
    }),
  ],
  controllers: [AuthController, UsersController],
  providers: [AuthService, UsersService, FirebaseAdminProvider],
  exports: [JwtModule],
})
export class AuthModule {}
