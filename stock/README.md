# Control de stock

Qué se lleva cada empleado a cada evento y qué devuelve. Es un proyecto aparte de
la página de la colonia: comparte con ella la base de datos y los usuarios.

## Cómo está guardado

- Las tablas de stock viven en el esquema `stock`. Las de la web siguen en `public`.
- La cantidad de un producto **no se guarda**: se suma de `Movimiento`. Cada movimiento
  pasa unidades de un lugar a otro (`DISPONIBLE` → `EN_EVENTO` → `DISPONIBLE`, `FALTANTE`...).
- `Operacion`, `Movimiento` y `Verificacion` **solo se agregan**. La base rechaza editarlos
  o borrarlos: un error se corrige con otra operación.
- Vistas: `Existencia` (cuánto hay en cada lugar) y `PendienteEvento` (qué le falta a cada evento).

## Puesta en marcha

1. Copiar `.env.example` como `.env` y completarlo.
2. `npm install`
3. `npm run db:deploy` crea las tablas de stock.
4. `npm run db:inventario -- --usuario tu@email.com` crea el rol Empleado y carga el
   inventario inicial, una sola vez.

## Cuidado con Prisma

La base tiene los datos reales de la colonia. Desde esta carpeta:

- **No usar** `prisma migrate dev`, `prisma migrate reset` ni `prisma db push`.
- **No agregar** `public` a `schemas` en `prisma/schema.prisma`.
- Para una migración nueva, comparar los dos esquemas sin tocar ninguna base:

  ```bash
  git show HEAD:stock/prisma/schema.prisma > /tmp/antes.prisma
  npx prisma migrate diff --from-schema /tmp/antes.prisma --to-schema prisma/schema.prisma --script
  ```

  Guardar el resultado en `prisma/migrations/<fecha>_<nombre>/migration.sql`, revisarlo y
  aplicarlo con `npm run db:deploy`.
- `prisma/identidad.prisma` es una copia de las tablas de usuarios de la web. Si cambian
  allá, copiar el cambio.

## Pruebas

`npm test`. Las reglas de la base se prueban solo si hay una base **de prueba**, vacía y ya
migrada (primero la web, después stock), en `DATABASE_URL_PRUEBAS`.
