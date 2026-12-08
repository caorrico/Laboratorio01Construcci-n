# Pruebas de RolService

El repositorio TypeORM se sustituye por mocks de create, save, find, findOneBy y delete. Cada prueba prepara nuevos mocks y aplica Arrange, Act y Assert.

| Caso | Metodo | Escenario | Mock | Resultado y asercion principal |
| --- | --- | --- | --- | --- |
| R01 | create | Creacion correcta | create retorna Rol y save resuelve | Retorna la entidad; verifica argumentos y una llamada por operacion. |
| R02 | create | Nombre duplicado y otros errores | save rechaza QueryFailedError 23505, 99999 o Error | ConflictException por duplicado; propaga los demas errores. |
| R03 | findAll | Lista con roles y vacia | find resuelve lista y [] | Retorna ambas listas y consulta sin argumentos. |
| R04 | findAll | Consulta fallida | find rechaza Error | Propaga el mismo error. |
| R05 | findOne | UUID existente | findOneBy resuelve Rol | Retorna la entidad y consulta por id_rol. |
| R06 | findOne | UUID inexistente | findOneBy resuelve null | NotFoundException con Rol no encontrado. |
| R07 | update | Actualizacion parcial | findOneBy resuelve Rol y save resuelve actualizado | Conserva los campos no enviados y no muta el original. |
| R08 | update | UUID inexistente y nombre duplicado | findOneBy resuelve null; luego save rechaza 23505 | No guarda si no existe; ConflictException si el nombre se repite. |
| R09 | remove | Eliminacion correcta | findOneBy resuelve Rol y delete resuelve affected 1 | delete(id) una vez y mensaje Rol eliminado correctamente. |
| R10 | remove | UUID inexistente y rol asignado | findOneBy resuelve null; luego delete rechaza 23503 | No elimina si no existe; ConflictException por referencia a usuario. |

## Cobertura

| Medicion | Sentencias | Ramas | Funciones | Lineas |
| --- | --- | --- | --- | --- |
| Inicial R01 y R06 | 40.62 % | 25 % | 42.85 % | 34.48 % |
| Final R01 a R10 | 100 % | 100 % | 100 % | 100 % |

La configuracion exige al menos 80 % de sentencias y ramas para cada servicio. Las pruebas unitarias se ejecutan sin PostgreSQL.

## Integracion y HTTP

rol.integration.spec.ts contiene I01 (guardar y consultar en PostgreSQL) e I02 (nombre duplicado, ConflictException y un solo registro). Utiliza biblioteca_test_db en 127.0.0.1:5435, con DB_TEST_PASSWORD y tabla limpia por caso.

El caso HTTP automatizado comprueba POST, GET, PATCH y DELETE /rol, nombre duplicado 409, datos y UUID invalidos 400, y operaciones con un UUID eliminado 404. Levanta NestJS en un puerto temporal y utiliza unicamente PostgreSQL de pruebas.
