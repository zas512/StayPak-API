import { ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { NestExpressApplication } from "@nestjs/platform-express";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import helmet from "helmet";
import { resolve } from "node:path";
import { AppModule } from "./app.module";

import { toNodeHandler } from "better-auth/node";
import { auth } from "./auth/session";

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  // Security
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" }
    })
  );
  app.useStaticAssets(resolve("uploads/avatars"), {
    prefix: "/uploads/avatars/",
    index: false,
    setHeaders: (res) => {
      res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
      res.setHeader("X-Content-Type-Options", "nosniff");
    },
  });
  // CORS
  const allowedOrigins = process.env
    .FRONTEND_URL!.split(",")
    .map((o) => o.trim());
  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
    methods: ["GET", "QUERY", "POST", "PATCH", "DELETE", "OPTIONS", "PUT"],
    allowedHeaders: ["Content-Type", "Accept", "x-staypak-client", "expo-origin"]
  });
  app.getHttpAdapter().getInstance().all("/api/auth/*path", toNodeHandler(auth));
  // Global prefix
  app.setGlobalPrefix("api");
  // Validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true
      }
    })
  );
  // Graceful shutdown
  app.enableShutdownHooks();
  // Swagger
  const config = new DocumentBuilder()
    .setTitle("StayPak API")
    .setDescription("Airbnb clone for Pakistani market - API Documentation")
    .setVersion("1.0")
    .addTag("auth", "Authentication endpoints")
    .addTag("users", "User management")
    .addTag("listings", "Property listings")
    .addTag("bookings", "Booking management")
    .addTag("reviews", "Reviews and ratings")
    .addTag("messages", "Messaging between users")
    .addCookieAuth()
    .addOAuth2()
    .build();
  const documentFactory = () => SwaggerModule.createDocument(app, config);
  SwaggerModule.setup("api/docs", app, documentFactory);

  const port = process.env.PORT!;
  await app.listen(port);
  console.log(`StayPak API running on http://localhost:${port}/api`);
  console.log(`Swagger docs available at http://localhost:${port}/api/docs`);
}
void bootstrap();
