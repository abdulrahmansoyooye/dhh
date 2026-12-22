import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Teacher } from '../entities/teacher.entity.js';
import { ConfigService } from '@nestjs/config';
import { AuthGuard } from './auth.guard.js';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { loginThrottlers } from './login-throttlers.js';

@Module({
  imports:[
    TypeOrmModule.forFeature([Teacher]),
    ThrottlerModule.forRoot(loginThrottlers),
    JwtModule.registerAsync({
        inject:[ConfigService],
        useFactory:(config:ConfigService)=>({
          secret:config.getOrThrow<string>('JWT_SECRET'),
          signOptions:{
            algorithm:'HS256',
            expiresIn:config.getOrThrow<number>("JWT_EXPIRES_IN_SECONDS")
          },
          verifyOptions:{algorithms:["HS256"]}
        })
    })
  ],
  controllers: [AuthController],
  providers: [AuthService, AuthGuard, ThrottlerGuard],
  exports:[AuthGuard, JwtModule]
})
export class AuthModule {}
