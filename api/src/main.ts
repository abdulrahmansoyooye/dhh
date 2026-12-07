import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { ConfigService } from '@nestjs/config';
import { ValidationPipe } from '@nestjs/common';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();

  app.useGlobalPipes(
    new ValidationPipe({whitelist:true,forbidNonWhitelisted:true,transform:true})
  )
  const config = app.get(ConfigService)
  await app.listen(config.getOrThrow<number>("PORT"));
}
await bootstrap();
