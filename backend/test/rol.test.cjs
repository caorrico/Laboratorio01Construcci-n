const { test } = require("node:test");
const assert = require("node:assert/strict");
require("reflect-metadata");
const { Test } = require("@nestjs/testing");
const { TypeOrmModule } = require("@nestjs/typeorm");
const { ValidationPipe } = require("@nestjs/common");
const { AuthGuard } = require("@nestjs/passport");
const { RolesGuard } = require("../dist/auth/roles.guard.js");
const { RolModule } = require("../dist/rol/rol.module.js");
const { Rol } = require("../dist/rol/entities/rol.entity.js");

test("CRUD HTTP de Rol con PostgreSQL de pruebas", async () => {
  assert.ok(process.env.DB_TEST_PASSWORD, "Falta DB_TEST_PASSWORD");
  const module = await Test.createTestingModule({
    imports: [
      TypeOrmModule.forRoot({
        type: "postgres",
        host: "127.0.0.1",
        port: 5435,
        username: "biblioteca_test",
        password: process.env.DB_TEST_PASSWORD,
        database: "biblioteca_test_db",
        entities: [Rol],
        synchronize: true,
        retryAttempts: 1,
      }),
      RolModule,
    ],
  })
    .overrideGuard(AuthGuard("jwt"))
    .useValue({ canActivate: () => true })
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => true })
    .compile();
  const app = module.createNestApplication();
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );
  let id;
  let request;
  try {
    await app.listen(0, "127.0.0.1");
    const base = await app.getUrl();
    request = async (method, path = "", body) => {
      const response = await fetch(base + "/rol" + path, {
        method,
        headers: { "Content-Type": "application/json" },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      return { status: response.status, data: await response.json() };
    };
    const dto = { nombre: `HTTP-${Date.now()}`, descripcion: "Rol de prueba" };
    const created = await request("POST", "", dto);
    assert.equal(created.status, 201);
    id = created.data.id_rol;
    assert.match(id, /^[a-f0-9-]{36}$/);
    assert.equal(created.data.estado, true);
    const list = await request("GET");
    assert.equal(list.status, 200);
    assert.ok(list.data.some((rol) => rol.id_rol === id));
    const found = await request("GET", "/" + id);
    assert.equal(found.status, 200);
    assert.equal(found.data.nombre, dto.nombre);
    const updated = await request("PATCH", "/" + id, {
      descripcion: "Actualizada",
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.data.descripcion, "Actualizada");
    assert.equal(updated.data.nombre, dto.nombre);
    assert.equal((await request("POST", "", dto)).status, 409);
    for (const nombre of ["", "x".repeat(51), 123]) {
      assert.equal((await request("POST", "", { nombre })).status, 400);
    }
    assert.equal((await request("GET", "/uuid-invalido")).status, 400);
    assert.equal((await request("DELETE", "/" + id)).status, 200);
    assert.equal((await request("GET", "/" + id)).status, 404);
    assert.equal(
      (await request("PATCH", "/" + id, { descripcion: "No existe" })).status,
      404,
    );
    assert.equal((await request("DELETE", "/" + id)).status, 404);
    id = undefined;
  } finally {
    if (id && request) await request("DELETE", "/" + id);
    await app.close();
  }
});
