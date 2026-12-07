import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Teacher } from '../entities/teacher.entity.js';
import { ConfigService } from '@nestjs/config';
import { verify } from 'crypto';
import { AuthGuard } from './auth.guard.js';

@Module({
  imports:[
    TypeOrmModule.forFeature([Teacher]),
    JwtModule.registerAsync({
        inject:[ConfigService],
        useFactory:(config:ConfigService)=>({
          secret:config.getOrThrow<string>('JWT_SECRET')
        }),
        signOptions:{
          algorithm:'HS256',
          expiresIn:config.getOrThrow<number>("JWT_EXPIRES_IN_SECONDS")
        },
        verifyOptions:{algorithms:["HS256"]}
    })
  ],
  controllers: [AuthController],
  providers: [AuthService,AuthGuard],
  // exports:[Auth]
})
export class AuthModule {}
