import { Module } from '@nestjs/common';
import {ConfigModule, ConfigService} from "@nestjs/config"
import { TypeOrmModule } from '@nestjs/typeorm';
import { HealthModule } from './health.module.js';
import {validate} from './Env.validation.js'
import { buildDatabaseOptions } from './config/database.js';
import { AuthModule } from './auth/auth.module.js';
import { SectionsModule } from './sections/sections.module.js';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
@Module({
  imports: [
    ConfigModule.forRoot({isGlobal:true,validate}),
    TypeOrmModule.forRootAsync({
      inject:[ConfigService],
     useFactory: (config: ConfigService) =>
        buildDatabaseOptions(
          config.getOrThrow<string>('DATABASE_URL'),
          config.getOrThrow<boolean>('DATABASE_SSL'),
        ),
    }),
    HealthModule,
    AuthModule,
    SectionsModule
  ],
  controllers: [AppController],
  providers: [AppService],
  
})
export class AppModule {}
