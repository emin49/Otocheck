import { Global, Module } from '@nestjs/common';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { AuthzService } from './authz.service.js';
import { MeController } from './me.controller.js';
import { PasswordService } from './password.service.js';
import { TokenService } from './token.service.js';

@Global()
@Module({
  controllers: [AuthController, MeController],
  providers: [AuthService, AuthzService, PasswordService, TokenService],
  exports: [AuthzService, TokenService],
})
export class AuthModule {}
