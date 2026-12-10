import { AuthModule } from "./auth/auth.module";
import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { TypeOrmModule } from "@nestjs/typeorm";
import { PersonaModule } from "./persona/persona.module";
import { RolModule } from "./rol/rol.module";
import { Rol } from "./rol/entities/rol.entity";
import { Persona } from "./persona/entities/persona.entity";
import { AppController } from "./app.controller";
import { AppService } from "./app.service";
@Module({
  imports: [
    AuthModule,
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ["../.env", ".env"] }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: "postgres",
        host: config.get<string>("DB_HOST") ?? "localhost",
        port: Number(config.get<string>("DB_PORT") ?? 5434),
        username: config.get<string>("DB_USER") ?? "biblioteca",
        password: config.getOrThrow<string>("POSTGRES_PASSWORD"),
        database: config.get<string>("DB_NAME") ?? "biblioteca_db",
        entities: [Persona, Rol],
        autoLoadEntities: true,
        synchronize: false,
      }),
    }),
    PersonaModule,
    RolModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
