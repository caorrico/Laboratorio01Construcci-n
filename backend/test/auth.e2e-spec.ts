import { JwtService } from "@nestjs/jwt";
import { INestApplication, ValidationPipe } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { DataSource } from "typeorm";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { MailService } from "../src/auth/mail.service";

describe("Lab04: integración + HTTP + PostgreSQL de pruebas", () => {
  let app: INestApplication;
  let db: DataSource;
  let codigoRecibido = "";
  const sufijo = randomUUID().slice(0, 8);
  const username = `lab_${sufijo}`;
  const identificacion = `L04-${sufijo}`;
  const password = randomUUID();
  const datos = {
    nombres: "Ana",
    apellidos: "Prueba",
    identificacion,
    correo: "ana@example.test",
    username,
    password,
  };
  let accessToken = "";

  beforeAll(async () => {
    if (process.env.DB_NAME !== "biblioteca_test") {
      throw new Error(
        "Protección: ejecutar SOLO contra DB_NAME=biblioteca_test",
      );
    }
    // Importación diferida: primero se confirma el nombre de BD de pruebas.
    const { AppModule } = await import("../src/app.module");
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MailService)
      .useValue({
        enviarCodigo: (_correo: string, codigo: string) => {
          codigoRecibido = codigo;
          return Promise.resolve();
        },
      })
      .compile();
    app = module.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
    db = app.get(DataSource);
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  it("I01 registro crea 3 entidades y prepara un correo", async () => {
    await request(app.getHttpServer())
      .post("/auth/registro")
      .send(datos)
      .expect(201);
    expect(codigoRecibido).toMatch(/^\d{6}$/);
    const filas: Array<{
      id_persona: string;
      id_usuario: string;
      id_rol: string;
    }> = await db.query(
      `SELECT p.id_persona, u.id_usuario, ur.id_rol
       FROM persona p JOIN usuario u ON u.id_persona=p.id_persona
       JOIN usuario_rol ur ON ur.id_usuario=u.id_usuario
       WHERE p.identificacion=$1`,
      [identificacion],
    );
    expect(filas).toHaveLength(1);
  });

  it("I02 rechaza usuario duplicado (HTTP 409)", async () => {
    await request(app.getHttpServer())
      .post("/auth/registro")
      .send(datos)
      .expect(409);
  });

  it("I03 fallo interno revierte Persona + Usuario + UsuarioRol", async () => {
    // Trigger TEMPORAL en la BD exclusiva de pruebas para provocar fallo en la tercera inserción.
    await db.query("DROP TRIGGER IF EXISTS lab04_forzar_error ON usuario_rol");
    await db.query("DROP FUNCTION IF EXISTS lab04_fallar_rol()");
    await db.query(`CREATE OR REPLACE FUNCTION lab04_fallar_rol() RETURNS trigger AS $$
      BEGIN RAISE EXCEPTION 'fallo controlado para rollback'; END; $$ LANGUAGE plpgsql`);
    await db.query(`CREATE TRIGGER lab04_forzar_error BEFORE INSERT ON usuario_rol
      FOR EACH ROW EXECUTE FUNCTION lab04_fallar_rol()`);
    const otraId = `ERR-${randomUUID().slice(0, 8)}`;
    try {
      await request(app.getHttpServer())
        .post("/auth/registro")
        .send({ ...datos, identificacion: otraId, username: `err_${sufijo}` })
        .expect(500);
      const filas: Array<{ total: string }> = await db.query(
        "SELECT COUNT(*) AS total FROM persona WHERE identificacion=$1",
        [otraId],
      );
      expect(Number(filas[0].total)).toBe(0);
    } finally {
      await db.query(
        "DROP TRIGGER IF EXISTS lab04_forzar_error ON usuario_rol",
      );
      await db.query("DROP FUNCTION IF EXISTS lab04_fallar_rol()");
    }
  });

  it("I04 login bloqueado si correo no está verificado", async () => {
    await request(app.getHttpServer())
      .post("/auth/login")
      .send({ username, password })
      .expect(401);
  });

  it("I05 código incorrecto falla; código correcto activa la cuenta", async () => {
    const falso = codigoRecibido === "999999" ? "999998" : "999999";
    await request(app.getHttpServer())
      .post("/auth/verificar")
      .send({ username, codigo: falso })
      .expect(400);
    await request(app.getHttpServer())
      .post("/auth/verificar")
      .send({ username, codigo: codigoRecibido })
      .expect(201);
    const filas: Array<{ correo_verificado: boolean }> = await db.query(
      "SELECT correo_verificado FROM usuario WHERE username=$1",
      [username],
    );
    expect(filas[0].correo_verificado).toBe(true);
  });

  it("I06 credenciales válidas reciben JWT; inválidas HTTP 401", async () => {
    await request(app.getHttpServer())
      .post("/auth/login")
      .send({ username, password: randomUUID() })
      .expect(401);
    const res = await request(app.getHttpServer())
      .post("/auth/login")
      .send({ username, password })
      .expect(201);
    accessToken = res.body.access_token;
    expect(accessToken.split(".")).toHaveLength(3);
  });

  it("I07 sin token HTTP 401 y lector sin rol admin HTTP 403", async () => {
    await request(app.getHttpServer()).get("/auth/perfil").expect(401);
    await request(app.getHttpServer()).get("/persona").expect(401);
    await request(app.getHttpServer())
      .get("/auth/perfil")
      .set("Authorization", `Bearer ${accessToken}`)
      .expect(200);
    await request(app.getHttpServer())
      .get("/auth/admin/usuarios")
      .set("Authorization", `Bearer ${accessToken}`)
      .expect(403);
    await request(app.getHttpServer())
      .get("/persona")
      .set("Authorization", `Bearer ${accessToken}`)
      .expect(403);
  });

  it("I08 al asignar ADMINISTRADOR se autoriza sin cambiar la API", async () => {
    await db.query(
      `INSERT INTO usuario_rol (id_usuario, id_rol)
       SELECT u.id_usuario, r.id_rol FROM usuario u CROSS JOIN rol r
       WHERE u.username=$1 AND r.nombre='ADMINISTRADOR'
       ON CONFLICT (id_usuario, id_rol) DO NOTHING`,
      [username],
    );
    await request(app.getHttpServer())
      .get("/auth/admin/usuarios")
      .set("Authorization", `Bearer ${accessToken}`)
      .expect(200);
    await request(app.getHttpServer())
      .get("/persona")
      .set("Authorization", `Bearer ${accessToken}`)
      .expect(200);
  });

  it("I09 rechaza JWT con firma incorrecta, vencido o mal formado", async () => {
    const jwt = app.get(JwtService);
    const filas: Array<{ id_usuario: string }> = await db.query(
      "SELECT id_usuario FROM usuario WHERE username=$1",
      [username],
    );
    const firmadoPorOtro = await jwt.signAsync(
      { sub: filas[0].id_usuario },
      { secret: "clave-incorrecta-solo-de-pruebas" },
    );
    const vencido = await jwt.signAsync(
      { sub: filas[0].id_usuario },
      { expiresIn: -1 },
    );
    await Promise.all(
      [firmadoPorOtro, vencido, "no-es-jwt"].map((token) =>
        request(app.getHttpServer())
          .get("/auth/perfil")
          .set("Authorization", `Bearer ${token}`)
          .expect(401),
      ),
    );
  });

  it("I10 desactivar la cuenta invalida el acceso con el JWT existente", async () => {
    await db.query("UPDATE usuario SET estado=false WHERE username=$1", [
      username,
    ]);
    try {
      await request(app.getHttpServer())
        .get("/auth/perfil")
        .set("Authorization", `Bearer ${accessToken}`)
        .expect(401);
    } finally {
      await db.query("UPDATE usuario SET estado=true WHERE username=$1", [
        username,
      ]);
    }
  });

  it("I11 protege Rol y obtiene los roles actuales de PostgreSQL", async () => {
    await request(app.getHttpServer()).get("/rol").expect(401);
    await db.query(
      `UPDATE usuario_rol ur SET estado=false FROM usuario u, rol r
      WHERE ur.id_usuario=u.id_usuario AND ur.id_rol=r.id_rol AND u.username=$1 AND r.nombre='ADMINISTRADOR'`,
      [username],
    );
    try {
      await request(app.getHttpServer())
        .get("/rol")
        .set("Authorization", `Bearer ${accessToken}`)
        .expect(403);
    } finally {
      await db.query(
        `UPDATE usuario_rol ur SET estado=true FROM usuario u, rol r
        WHERE ur.id_usuario=u.id_usuario AND ur.id_rol=r.id_rol AND u.username=$1 AND r.nombre='ADMINISTRADOR'`,
        [username],
      );
    }
    await request(app.getHttpServer())
      .get("/rol")
      .set("Authorization", `Bearer ${accessToken}`)
      .expect(200);
  });

  it("I12 no almacena credenciales en claro ni permite reutilizar un codigo", async () => {
    const filas: Array<{ password_hash: string; codigo_hash: string }> =
      await db.query(
        `SELECT u.password_hash, v.codigo_hash
      FROM usuario u JOIN verificacion_usuario v ON v.id_usuario=u.id_usuario WHERE u.username=$1`,
        [username],
      );
    expect(filas[0].password_hash).not.toBe(password);
    expect(filas[0].codigo_hash).toMatch(/^[a-f0-9]{64}$/);
    expect(filas[0].codigo_hash).not.toBe(codigoRecibido);
    await request(app.getHttpServer())
      .post("/auth/verificar")
      .send({ username, codigo: codigoRecibido })
      .expect(400);
  });

  it("I13 rechaza el codigo vencido y el limite de cinco intentos", async () => {
    const filas: Array<{
      id_verificacion: string;
      usado: boolean;
      vence_en: Date;
      intentos: number;
    }> = await db.query(
      `SELECT v.id_verificacion,v.usado,v.vence_en,v.intentos
      FROM verificacion_usuario v JOIN usuario u ON u.id_usuario=v.id_usuario WHERE u.username=$1 ORDER BY v.fecha_creacion DESC`,
      [username],
    );
    const verificacion = filas[0];
    await db.query(
      "UPDATE usuario SET correo_verificado=false WHERE username=$1",
      [username],
    );
    try {
      await db.query(
        "UPDATE verificacion_usuario SET usado=false, intentos=0, vence_en=$2 WHERE id_verificacion=$1",
        [verificacion.id_verificacion, new Date(Date.now() - 1000)],
      );
      await request(app.getHttpServer())
        .post("/auth/verificar")
        .send({ username, codigo: codigoRecibido })
        .expect(400);
      await db.query(
        "UPDATE verificacion_usuario SET intentos=5, vence_en=$2 WHERE id_verificacion=$1",
        [verificacion.id_verificacion, new Date(Date.now() + 600000)],
      );
      await request(app.getHttpServer())
        .post("/auth/verificar")
        .send({ username, codigo: codigoRecibido })
        .expect(400);
    } finally {
      await db.query(
        "UPDATE verificacion_usuario SET usado=$2, vence_en=$3, intentos=$4 WHERE id_verificacion=$1",
        [
          verificacion.id_verificacion,
          verificacion.usado,
          verificacion.vence_en,
          verificacion.intentos,
        ],
      );
      await db.query(
        "UPDATE usuario SET correo_verificado=true WHERE username=$1",
        [username],
      );
    }
  });
});
