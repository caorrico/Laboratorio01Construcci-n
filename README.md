# Sistema Bibliotecario

Laboratorio 01 de Construcción y Evolución del Software: modelo de datos al primer CRUD REST. Implementación del contenido de `Laboratorio01_Comandos.docx` con NestJS, TypeORM y PostgreSQL 17 en Docker.

## 1. Requisitos

Visual Studio Code, Git, Node.js 22 o superior, npm y Docker Desktop iniciado. DBeaver y Postman son opcionales.

## 2. Repositorio y ramas

```powershell
git clone https://github.com/caorrico/Laboratorio01Construcci-n.git
cd Laboratorio01Construcci-n
git switch desarrollo
git branch -a
```

El repositorio contiene las ramas `master`, `pruebas` y `desarrollo`.

## 3. Configurar PostgreSQL

Desde la raíz:

```powershell
Copy-Item .env.example .env
# Editar .env y definir POSTGRES_PASSWORD con la contraseña local.
docker version
docker compose up -d
docker compose ps
docker compose exec postgres psql -U biblioteca -d biblioteca_db
```

En `psql`, crear las tablas ejecutando el contenido de `database/01_schema.sql` en este orden: `persona`, `usuario`, `rol`, `usuario_rol`. Para cargar el archivo sin copiarlo manualmente, salir de psql con `\q` y ejecutar:

```powershell
docker cp ./database/01_schema.sql biblioteca-postgres:/tmp/01_schema.sql
docker compose exec postgres psql -U biblioteca -d biblioteca_db -v ON_ERROR_STOP=1 -f /tmp/01_schema.sql
```

Ejecutar la creación de tablas una sola vez en la base vacía. Docker usa `postgres:17`, contenedor `biblioteca-postgres`, puerto `5434`, base `biblioteca_db`, usuario `biblioteca` y volumen `biblioteca_pgdata`, como en la guía. Conectar DBeaver a `localhost:5434` con esos datos y la contraseña de `.env`.

## 4. Ejecutar NestJS

```powershell
cd backend
npm ci
npm run build
npm run start:dev
```

Abrir http://localhost:3000. El recurso es http://localhost:3000/persona. TypeORM usa el esquema SQL existente (`synchronize: false`); la contraseña se lee del `.env` de la raíz.

## 5. Probar el CRUD mediante PowerShell

Con NestJS ejecutándose, abrir otra terminal:

```powershell
$persona = @{
    nombres = "Ana"
    apellidos = "Perez"
    identificacion = "PRUEBA-001"
    correo = "ana.prueba@example.com"
    telefono = "0991234567"
} | ConvertTo-Json

Invoke-RestMethod -Uri "http://localhost:3000/persona" -Method Post -ContentType "application/json" -Body $persona
Invoke-RestMethod -Uri "http://localhost:3000/persona" -Method Get

$persona = Invoke-RestMethod -Uri "http://localhost:3000/persona" -Method Get
$id = ($persona | Where-Object { $_.identificacion -eq "PRUEBA-001" }).id_persona
Invoke-RestMethod -Uri "http://localhost:3000/persona/$id" -Method Get

$datos = @{ telefono = "0987654321" } | ConvertTo-Json
Invoke-RestMethod -Uri "http://localhost:3000/persona/$id" -Method Patch -ContentType "application/json" -Body $datos
Invoke-RestMethod -Uri "http://localhost:3000/persona/$id" -Method Get
Invoke-RestMethod -Uri "http://localhost:3000/persona/$id" -Method Delete

try {
    Invoke-RestMethod -Uri "http://localhost:3000/persona/$id" -Method Get
} catch {
    Write-Host "Código HTTP:" ([int]$_.Exception.Response.StatusCode)
    Write-Host "Detalle:" $_.ErrorDetails.Message
}

$datos = @{
    nombres = "Carlos"
    apellidos = "Lopez"
    identificacion = "PRUEBA-002"
    correo = "correo-invalido"
} | ConvertTo-Json

try {
    Invoke-RestMethod -Uri "http://localhost:3000/persona" -Method Post -ContentType "application/json" -Body $datos
} catch {
    Write-Host "Código HTTP:" ([int]$_.Exception.Response.StatusCode)
    Write-Host "Detalle:" $_.ErrorDetails.Message
}
```

Las comprobaciones finales deben producir HTTP 404 para la persona eliminada y HTTP 400 por correo inválido. La prueba automatizada equivalente está en `backend/test/persona.test.cjs`:

```powershell
cd backend
npm run test:e2e
```

## 6. Exportar el esquema y versionarlo

Desde la raíz, después de crear las tablas:

```powershell
docker compose exec postgres pg_dump -U biblioteca -d biblioteca_db --schema-only --no-owner --no-privileges -f /tmp/01_schema.sql
docker cp biblioteca-postgres:/tmp/01_schema.sql ./database/01_schema.sql
git add .gitignore docker-compose.yml database/01_schema.sql backend README.md .env.example
git commit -m "Configuracion inicial de PostgreSQL y CRUD de Persona"
git push origin desarrollo
```

`.env`, `node_modules` y `dist` están excluidos del repositorio.

## 7. Modelo de datos

Persona y Usuario son entidades distintas. Una Persona puede no tener cuenta; cada Usuario tiene una Persona obligatoria y exclusiva. Usuario y Rol se relacionan N:M mediante UsuarioRol, con restricción única de la pareja.

```mermaid
erDiagram
 PERSONA ||--o| USUARIO : tiene
 USUARIO ||--o{ USUARIO_ROL : recibe
 ROL ||--o{ USUARIO_ROL : asignado
 USUARIO ||--o{ PRESTAMO : solicita
 EJEMPLAR ||--o{ PRESTAMO : utilizado
 LIBRO ||--o{ EJEMPLAR : tiene
 USUARIO ||--o{ RESERVA : realiza
 LIBRO ||--o{ RESERVA : reservado
```

El DER incluye el contexto conceptual de catálogo y circulación de la guía. El SQL de esta práctica crea las cuatro tablas de identidad. Las entidades de préstamo, reserva, libro y ejemplar quedan en el modelo preliminar.

## 8. Estructura y alcance de esta práctica

```text
backend/
  src/
    persona/
      dto/create-persona.dto.ts
      dto/update-persona.dto.ts
      entities/persona.entity.ts
      persona.controller.ts
      persona.module.ts
      persona.service.ts
    app.controller.ts
    app.module.ts
    app.service.ts
    main.ts
  test/persona.test.cjs
database/01_schema.sql
docker-compose.yml
.env.example
.gitignore
README.md
```

Los DTO validan entradas; la entidad mapea la tabla; el servicio ejecuta el CRUD con el repositorio TypeORM; el controlador expone POST, GET, PATCH y DELETE; el módulo registra el recurso. Los archivos fuente son `.ts`, y `dist` es la salida compilada.

La continuación prevista en el Word es implementar los CRUD de Rol, Usuario y UsuarioRol, luego frontend y CI/CD. Esta entrega se limita al CRUD de Persona. Las credenciales provisionales Operador/Cliente del documento no se crean ni se usan: el laboratorio todavía no implementa autenticación.

## Verificación realizada

Compilación TypeScript correcta y prueba HTTP del CRUD aprobada contra PostgreSQL 17 real. Se verificaron POST, GET, PATCH y DELETE, correo inválido (400), identificación duplicada (409), UUID inválido (400) y consulta posterior a eliminación (404). Se utilizó un puerto temporal libre porque 3000 estaba ocupado en el equipo; el backend conserva el puerto 3000 indicado por la guía. La prueba admite `TEST_API_URL` para indicar otra URL de Persona.

## Laboratorio 02 Pruebas unitarias

Desde backend ejecutar `npm ci`, `npm test -- persona.service.spec.ts` y `npm run test:cov -- persona.service.spec.ts`.
Jest sustituye el repositorio mediante getRepositoryToken(Persona), sin iniciar PostgreSQL ni NestJS.
La suite contiene diez casos AAA. Usa delete porque es la operacion real de PersonaService.remove.
Cobertura inicial C01/C06: 40.62% sentencias, 25% ramas, 42.85% funciones y 34.48% lineas.
Cobertura final: 100% en las cuatro metricas del servicio. El umbral exigido es 80% de sentencias y ramas.
La regresion temporal de findOne produjo fallos C06, C08 y C10; despues de restaurar el servicio pasaron los diez casos.
Las salidas reales y resumenes de cobertura estan en docs/laboratorio02. coverage/ permanece excluido.
La cobertura mide este servicio y no valida controladores, DTO, SQL ni integracion HTTP.

## Laboratorio 03 CI del backend Persona

El workflow `.github/workflows/ci.yml` valida los push de desarrollo, pruebas y master, los pull requests hacia pruebas y master, y permite ejecucion manual. El job validar-backend instala dependencias, ejecuta ESLint, las pruebas unitarias con cobertura y la compilacion. Publica el artifact cobertura-persona. El job integracion-postgresql depende de la validacion y ejecuta I01 e I02 contra PostgreSQL 17 exclusivo para pruebas.

Desde backend:

```powershell
npm.cmd ci
npm.cmd run lint
npm.cmd run test:unit
npm.cmd run test:integration
npm.cmd run build
```

Las pruebas unitarias no requieren PostgreSQL. Las de integracion necesitan biblioteca-postgres-test en 127.0.0.1:5435, con usuario biblioteca_test, base biblioteca_test_db y DB_TEST_PASSWORD cargada en el entorno. La misma variable se configura como secreto de GitHub Actions. No versionar .env.

Desde la raiz, para cargar la variable local y comprobar la base:

```powershell
$env:DB_TEST_PASSWORD = (Get-Content .env | Where-Object { $_ -like 'DB_TEST_PASSWORD=*' } | Select-Object -Last 1) -replace '^DB_TEST_PASSWORD=', ''
docker start biblioteca-postgres-test
docker exec biblioteca-postgres-test pg_isready -U biblioteca_test -d biblioteca_test_db
```

I01 comprueba el guardado real y la consulta de una persona; I02 comprueba el rechazo de una identificacion duplicada y que siga existiendo un solo registro. La asercion negativa espera ConflictException porque PersonaService transforma el codigo PostgreSQL 23505. `synchronize: true` y la limpieza de tabla se usan unicamente en la base exclusiva de pruebas.

## Modulo Rol

El recurso `/rol` expone POST y GET, y GET/PATCH/DELETE `/rol/:id`. Mapea la tabla rol existente (id_rol, nombre unico de hasta 50 caracteres, descripcion opcional de hasta 255 y estado). Se reutiliza el esquema de database/01_schema.sql; no se modifica la base principal desde las pruebas.

Desde backend:

```powershell
npm.cmd run lint
npm.cmd run test:unit -- --coverage
npm.cmd run build
npm.cmd run test:integration
npm.cmd run test:e2e:rol
```

Los dos ultimos comandos usan PostgreSQL de pruebas y DB_TEST_PASSWORD, cargada desde el .env de la raiz. La matriz R01-R10 y la comparacion de cobertura estan en docs/roles/pruebas.md. El workflow ci.yml valida Persona y Rol en los dos jobs y publica cobertura-persona-rol. La rama roles tambien dispara Actions, y sus pull requests hacia desarrollo ejecutan la misma validacion.

## Laboratorio 04: identidad y JWT

El registro crea Persona, Usuario, UsuarioRol (LECTOR) y la verificacion en una transaccion. Mailpit recibe el codigo de seis digitos; se guarda su HMAC-SHA256, con vencimiento de diez minutos y cinco intentos. El login exige cuenta activa y correo verificado, valida bcrypt y emite un JWT de quince minutos. Persona y Rol requieren ADMINISTRADOR; los roles activos se consultan en la base en cada solicitud.

Con el kit ubicado en la raiz del repositorio, desde esa raiz:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\lab04-kit\preparar-db.ps1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\lab04-kit\probar.ps1 -PuertoBD 5434
```

PostgreSQL utiliza 5434, la API 3000 y Mailpit http://localhost:8025 (SMTP 1025). Las pruebas de Lab 04 usan exclusivamente biblioteca_test. JWT_SECRET y OTP_PEPPER se configuran en el .env local ignorado por Git. El instalador se ejecuta solo antes de completar la plantilla; no debe sobrescribir la implementacion terminada.

Las seis pruebas unitarias del generador y trece pruebas HTTP verifican registro, rollback, verificacion, login, firma y expiracion del JWT, cuentas inactivas y autorizacion con roles vigentes. El job integrar-auth reproduce las pruebas de Lab 04 con PostgreSQL en GitHub Actions.
