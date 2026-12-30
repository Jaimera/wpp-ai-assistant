import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { AppWorker } from './app.worker';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { abortOnError: false });
  NestFactory.createApplicationContext(AppWorker)

  const port = Number(process.env.PORT || 3000);
  await app.listen(port, '127.0.0.1');
}

bootstrap().catch((error: unknown) => {
  console.error('Unable to start the HTTP server:', error);
  process.exitCode = 1;
});
