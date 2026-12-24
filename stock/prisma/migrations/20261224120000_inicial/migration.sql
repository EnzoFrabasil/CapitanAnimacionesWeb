-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "stock";

-- CreateEnum
CREATE TYPE "stock"."NivelAcceso" AS ENUM ('EMPLEADO', 'ADMINISTRADOR');

-- CreateEnum
CREATE TYPE "stock"."EstadoEvento" AS ENUM ('PLANIFICADO', 'EN_CURSO', 'CON_PENDIENTES', 'CERRADO', 'CANCELADO');

-- CreateEnum
CREATE TYPE "stock"."TipoOperacion" AS ENUM ('ALTA', 'SALIDA', 'DEVOLUCION', 'CORRECCION', 'RESOLUCION', 'AJUSTE');

-- CreateEnum
CREATE TYPE "stock"."Ubicacion" AS ENUM ('EXTERIOR', 'DISPONIBLE', 'EN_EVENTO', 'POR_LIMPIAR', 'FUERA_DE_USO', 'FALTANTE', 'BAJA');

-- CreateEnum
CREATE TYPE "stock"."EstadoReclamo" AS ENUM ('PENDIENTE', 'ACEPTADO', 'RECHAZADO');

-- CreateTable
CREATE TABLE "stock"."AccesoRol" (
    "rolId" INTEGER NOT NULL,
    "nivel" "stock"."NivelAcceso" NOT NULL,

    CONSTRAINT "AccesoRol_pkey" PRIMARY KEY ("rolId")
);

-- CreateTable
CREATE TABLE "stock"."Categoria" (
    "id" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,

    CONSTRAINT "Categoria_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock"."Producto" (
    "id" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,
    "descripcion" TEXT,
    "categoriaId" INTEGER NOT NULL,
    "consumible" BOOLEAN NOT NULL DEFAULT false,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "fotoId" TEXT,

    CONSTRAINT "Producto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock"."Imagen" (
    "id" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "datos" BYTEA NOT NULL,
    "creadaEn" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Imagen_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock"."Composicion" (
    "contenedorId" INTEGER NOT NULL,
    "contenidoId" INTEGER NOT NULL,
    "cantidad" INTEGER NOT NULL,

    CONSTRAINT "Composicion_pkey" PRIMARY KEY ("contenedorId","contenidoId")
);

-- CreateTable
CREATE TABLE "stock"."Sugerencia" (
    "productoId" INTEGER NOT NULL,
    "sugeridoId" INTEGER NOT NULL,

    CONSTRAINT "Sugerencia_pkey" PRIMARY KEY ("productoId","sugeridoId")
);

-- CreateTable
CREATE TABLE "stock"."EventoStock" (
    "id" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,
    "inicio" TIMESTAMPTZ(3) NOT NULL,
    "fin" TIMESTAMPTZ(3) NOT NULL,
    "cliente" TEXT,
    "direccion" TEXT,
    "estado" "stock"."EstadoEvento" NOT NULL DEFAULT 'PLANIFICADO',
    "creadoPorId" INTEGER NOT NULL,
    "creadoEn" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EventoStock_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock"."Reserva" (
    "id" SERIAL NOT NULL,
    "eventoId" INTEGER NOT NULL,
    "productoId" INTEGER NOT NULL,
    "contenedorId" INTEGER,
    "cantidad" INTEGER NOT NULL,
    "usuarioId" INTEGER NOT NULL,
    "creadaEn" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Reserva_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock"."Operacion" (
    "id" SERIAL NOT NULL,
    "tipo" "stock"."TipoOperacion" NOT NULL,
    "eventoId" INTEGER,
    "usuarioId" INTEGER NOT NULL,
    "ocurrioEn" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cargadaEn" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "declaradaTarde" BOOLEAN NOT NULL DEFAULT false,
    "motivo" TEXT,

    CONSTRAINT "Operacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock"."Movimiento" (
    "id" SERIAL NOT NULL,
    "operacionId" INTEGER NOT NULL,
    "productoId" INTEGER NOT NULL,
    "contenedorId" INTEGER,
    "cantidad" INTEGER NOT NULL,
    "desde" "stock"."Ubicacion" NOT NULL,
    "hacia" "stock"."Ubicacion" NOT NULL,
    "resultadoId" INTEGER,
    "nota" TEXT,
    "corrigeId" INTEGER,

    CONSTRAINT "Movimiento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock"."Resultado" (
    "id" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,
    "destino" "stock"."Ubicacion" NOT NULL,
    "cierraPendiente" BOOLEAN NOT NULL,
    "exigeNota" BOOLEAN NOT NULL DEFAULT false,
    "soloConsumibles" BOOLEAN NOT NULL DEFAULT false,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "orden" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "Resultado_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock"."Verificacion" (
    "id" SERIAL NOT NULL,
    "operacionId" INTEGER NOT NULL,
    "usuarioId" INTEGER NOT NULL,
    "coincide" BOOLEAN NOT NULL,
    "nota" TEXT,
    "fecha" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Verificacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock"."Reclamo" (
    "id" SERIAL NOT NULL,
    "movimientoId" INTEGER NOT NULL,
    "usuarioId" INTEGER NOT NULL,
    "cantidad" INTEGER NOT NULL,
    "motivo" TEXT NOT NULL,
    "fecha" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "estado" "stock"."EstadoReclamo" NOT NULL DEFAULT 'PENDIENTE',
    "resueltoPorId" INTEGER,
    "decision" TEXT,
    "resueltoEn" TIMESTAMPTZ(3),

    CONSTRAINT "Reclamo_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Categoria_nombre_key" ON "stock"."Categoria"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "Producto_nombre_key" ON "stock"."Producto"("nombre");

-- CreateIndex
CREATE INDEX "Producto_categoriaId_idx" ON "stock"."Producto"("categoriaId");

-- CreateIndex
CREATE INDEX "Producto_fotoId_idx" ON "stock"."Producto"("fotoId");

-- CreateIndex
CREATE INDEX "Composicion_contenidoId_idx" ON "stock"."Composicion"("contenidoId");

-- CreateIndex
CREATE INDEX "Sugerencia_sugeridoId_idx" ON "stock"."Sugerencia"("sugeridoId");

-- CreateIndex
CREATE INDEX "EventoStock_inicio_fin_idx" ON "stock"."EventoStock"("inicio", "fin");

-- CreateIndex
CREATE INDEX "EventoStock_estado_idx" ON "stock"."EventoStock"("estado");

-- CreateIndex
CREATE INDEX "EventoStock_creadoPorId_idx" ON "stock"."EventoStock"("creadoPorId");

-- CreateIndex
CREATE INDEX "Reserva_eventoId_idx" ON "stock"."Reserva"("eventoId");

-- CreateIndex
CREATE INDEX "Reserva_productoId_idx" ON "stock"."Reserva"("productoId");

-- CreateIndex
CREATE INDEX "Reserva_contenedorId_idx" ON "stock"."Reserva"("contenedorId");

-- CreateIndex
CREATE INDEX "Reserva_usuarioId_idx" ON "stock"."Reserva"("usuarioId");

-- CreateIndex
CREATE INDEX "Operacion_eventoId_idx" ON "stock"."Operacion"("eventoId");

-- CreateIndex
CREATE INDEX "Operacion_usuarioId_cargadaEn_idx" ON "stock"."Operacion"("usuarioId", "cargadaEn");

-- CreateIndex
CREATE INDEX "Movimiento_operacionId_idx" ON "stock"."Movimiento"("operacionId");

-- CreateIndex
CREATE INDEX "Movimiento_productoId_contenedorId_idx" ON "stock"."Movimiento"("productoId", "contenedorId");

-- CreateIndex
CREATE INDEX "Movimiento_contenedorId_idx" ON "stock"."Movimiento"("contenedorId");

-- CreateIndex
CREATE INDEX "Movimiento_resultadoId_idx" ON "stock"."Movimiento"("resultadoId");

-- CreateIndex
CREATE INDEX "Movimiento_corrigeId_idx" ON "stock"."Movimiento"("corrigeId");

-- CreateIndex
CREATE UNIQUE INDEX "Resultado_nombre_key" ON "stock"."Resultado"("nombre");

-- CreateIndex
CREATE INDEX "Verificacion_usuarioId_idx" ON "stock"."Verificacion"("usuarioId");

-- CreateIndex
CREATE UNIQUE INDEX "Verificacion_operacionId_usuarioId_key" ON "stock"."Verificacion"("operacionId", "usuarioId");

-- CreateIndex
CREATE INDEX "Reclamo_movimientoId_idx" ON "stock"."Reclamo"("movimientoId");

-- CreateIndex
CREATE INDEX "Reclamo_usuarioId_idx" ON "stock"."Reclamo"("usuarioId");

-- CreateIndex
CREATE INDEX "Reclamo_estado_idx" ON "stock"."Reclamo"("estado");

-- CreateIndex
CREATE INDEX "Reclamo_resueltoPorId_idx" ON "stock"."Reclamo"("resueltoPorId");

-- AddForeignKey
ALTER TABLE "stock"."Producto" ADD CONSTRAINT "Producto_fotoId_fkey" FOREIGN KEY ("fotoId") REFERENCES "stock"."Imagen"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock"."Producto" ADD CONSTRAINT "Producto_categoriaId_fkey" FOREIGN KEY ("categoriaId") REFERENCES "stock"."Categoria"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock"."Composicion" ADD CONSTRAINT "Composicion_contenedorId_fkey" FOREIGN KEY ("contenedorId") REFERENCES "stock"."Producto"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock"."Composicion" ADD CONSTRAINT "Composicion_contenidoId_fkey" FOREIGN KEY ("contenidoId") REFERENCES "stock"."Producto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock"."Sugerencia" ADD CONSTRAINT "Sugerencia_productoId_fkey" FOREIGN KEY ("productoId") REFERENCES "stock"."Producto"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock"."Sugerencia" ADD CONSTRAINT "Sugerencia_sugeridoId_fkey" FOREIGN KEY ("sugeridoId") REFERENCES "stock"."Producto"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock"."Reserva" ADD CONSTRAINT "Reserva_eventoId_fkey" FOREIGN KEY ("eventoId") REFERENCES "stock"."EventoStock"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock"."Reserva" ADD CONSTRAINT "Reserva_productoId_fkey" FOREIGN KEY ("productoId") REFERENCES "stock"."Producto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock"."Reserva" ADD CONSTRAINT "Reserva_contenedorId_fkey" FOREIGN KEY ("contenedorId") REFERENCES "stock"."Producto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock"."Operacion" ADD CONSTRAINT "Operacion_eventoId_fkey" FOREIGN KEY ("eventoId") REFERENCES "stock"."EventoStock"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock"."Movimiento" ADD CONSTRAINT "Movimiento_operacionId_fkey" FOREIGN KEY ("operacionId") REFERENCES "stock"."Operacion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock"."Movimiento" ADD CONSTRAINT "Movimiento_productoId_fkey" FOREIGN KEY ("productoId") REFERENCES "stock"."Producto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock"."Movimiento" ADD CONSTRAINT "Movimiento_contenedorId_fkey" FOREIGN KEY ("contenedorId") REFERENCES "stock"."Producto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock"."Movimiento" ADD CONSTRAINT "Movimiento_resultadoId_fkey" FOREIGN KEY ("resultadoId") REFERENCES "stock"."Resultado"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock"."Movimiento" ADD CONSTRAINT "Movimiento_corrigeId_fkey" FOREIGN KEY ("corrigeId") REFERENCES "stock"."Movimiento"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock"."Verificacion" ADD CONSTRAINT "Verificacion_operacionId_fkey" FOREIGN KEY ("operacionId") REFERENCES "stock"."Operacion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock"."Reclamo" ADD CONSTRAINT "Reclamo_movimientoId_fkey" FOREIGN KEY ("movimientoId") REFERENCES "stock"."Movimiento"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ═════════════════════════════════════════════════════════════════════════════
-- Escrito a mano: relaciones con los usuarios y roles de la web.
-- RESTRICT: no se puede borrar a alguien que tiene historial (sí desactivarlo).
-- ═════════════════════════════════════════════════════════════════════════════

ALTER TABLE "stock"."AccesoRol" ADD CONSTRAINT "AccesoRol_rolId_fkey" FOREIGN KEY ("rolId") REFERENCES "public"."Rol"("id") ON DELETE CASCADE;
ALTER TABLE "stock"."EventoStock" ADD CONSTRAINT "EventoStock_creadoPorId_fkey" FOREIGN KEY ("creadoPorId") REFERENCES "public"."Usuario"("id") ON DELETE RESTRICT;
ALTER TABLE "stock"."Reserva" ADD CONSTRAINT "Reserva_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "public"."Usuario"("id") ON DELETE RESTRICT;
ALTER TABLE "stock"."Operacion" ADD CONSTRAINT "Operacion_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "public"."Usuario"("id") ON DELETE RESTRICT;
ALTER TABLE "stock"."Verificacion" ADD CONSTRAINT "Verificacion_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "public"."Usuario"("id") ON DELETE RESTRICT;
ALTER TABLE "stock"."Reclamo" ADD CONSTRAINT "Reclamo_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "public"."Usuario"("id") ON DELETE RESTRICT;
ALTER TABLE "stock"."Reclamo" ADD CONSTRAINT "Reclamo_resueltoPorId_fkey" FOREIGN KEY ("resueltoPorId") REFERENCES "public"."Usuario"("id") ON DELETE RESTRICT;

-- ═════════════════════════════════════════════════════════════════════════════
-- Escrito a mano: reglas que tienen que valer aunque la aplicación tenga un error.
-- ═════════════════════════════════════════════════════════════════════════════

-- ── Datos válidos ───────────────────────────────────────────────────────────

ALTER TABLE "stock"."Composicion"
  ADD CONSTRAINT "Composicion_cantidad_positiva" CHECK ("cantidad" > 0),
  ADD CONSTRAINT "Composicion_no_a_si_mismo" CHECK ("contenedorId" <> "contenidoId");
ALTER TABLE "stock"."Sugerencia"
  ADD CONSTRAINT "Sugerencia_no_a_si_mismo" CHECK ("productoId" <> "sugeridoId");
ALTER TABLE "stock"."EventoStock"
  ADD CONSTRAINT "EventoStock_fin_despues_de_inicio" CHECK ("fin" > "inicio");
ALTER TABLE "stock"."Reserva"
  ADD CONSTRAINT "Reserva_cantidad_positiva" CHECK ("cantidad" > 0);
ALTER TABLE "stock"."Movimiento"
  ADD CONSTRAINT "Movimiento_cantidad_positiva" CHECK ("cantidad" > 0),
  ADD CONSTRAINT "Movimiento_no_dentro_de_si" CHECK ("contenedorId" <> "productoId");
ALTER TABLE "stock"."Reclamo"
  ADD CONSTRAINT "Reclamo_cantidad_positiva" CHECK ("cantidad" > 0);
ALTER TABLE "stock"."Operacion"
  ADD CONSTRAINT "Operacion_con_evento" CHECK ("tipo" NOT IN ('SALIDA', 'DEVOLUCION') OR "eventoId" IS NOT NULL),
  ADD CONSTRAINT "Operacion_tarde_con_motivo" CHECK (NOT "declaradaTarde" OR length(trim(coalesce("motivo", ''))) > 0);

-- Una sola reserva por producto (y tupper) en cada evento: para llevar más, se cambia la cantidad.
CREATE UNIQUE INDEX "Reserva_unica" ON "stock"."Reserva" ("eventoId", "productoId", (coalesce("contenedorId", 0)));

-- ── Un contenedor no puede terminar adentro de sí mismo (A en B y B en A) ───

CREATE FUNCTION "stock"."composicion_sin_circulos"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  -- De a un cambio por vez, para que dos personas no armen un círculo entre las dos.
  PERFORM pg_advisory_xact_lock(hashtext('stock.Composicion'));
  IF EXISTS (
    WITH RECURSIVE adentro AS (
      SELECT "contenidoId" FROM "stock"."Composicion" WHERE "contenedorId" = NEW."contenidoId"
      UNION
      SELECT c."contenidoId" FROM "stock"."Composicion" c JOIN adentro a ON c."contenedorId" = a."contenidoId"
    )
    SELECT 1 FROM adentro WHERE "contenidoId" = NEW."contenedorId"
  ) THEN
    RAISE EXCEPTION 'STOCK_CIRCULO: el producto % ya contiene al %', NEW."contenidoId", NEW."contenedorId";
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "Composicion_sin_circulos" BEFORE INSERT OR UPDATE ON "stock"."Composicion"
  FOR EACH ROW EXECUTE FUNCTION "stock"."composicion_sin_circulos"();

-- ── Historial: se agrega, nunca se edita ni se borra ────────────────────────

CREATE FUNCTION "stock"."solo_agregar"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'STOCK_SOLO_AGREGAR: % no se puede editar ni borrar, se corrige con una operación nueva', TG_TABLE_NAME;
END $$;
CREATE TRIGGER "Operacion_solo_agregar" BEFORE UPDATE OR DELETE OR TRUNCATE ON "stock"."Operacion"
  FOR EACH STATEMENT EXECUTE FUNCTION "stock"."solo_agregar"();
CREATE TRIGGER "Movimiento_solo_agregar" BEFORE UPDATE OR DELETE OR TRUNCATE ON "stock"."Movimiento"
  FOR EACH STATEMENT EXECUTE FUNCTION "stock"."solo_agregar"();
CREATE TRIGGER "Verificacion_solo_agregar" BEFORE UPDATE OR DELETE OR TRUNCATE ON "stock"."Verificacion"
  FOR EACH STATEMENT EXECUTE FUNCTION "stock"."solo_agregar"();
CREATE TRIGGER "Reclamo_no_borrar" BEFORE DELETE OR TRUNCATE ON "stock"."Reclamo"
  FOR EACH STATEMENT EXECUTE FUNCTION "stock"."solo_agregar"();

-- La hora de carga la pone la base, aunque manden otra.
CREATE FUNCTION "stock"."hora_de_carga"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW."cargadaEn" := now();
  RETURN NEW;
END $$;
CREATE TRIGGER "Operacion_hora_de_carga" BEFORE INSERT ON "stock"."Operacion"
  FOR EACH ROW EXECUTE FUNCTION "stock"."hora_de_carga"();

-- ── No se puede mover lo que no hay ─────────────────────────────────────────

CREATE FUNCTION "stock"."controlar_existencia"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  op record;
  saldo integer;
BEGIN
  SELECT "eventoId", "declaradaTarde" INTO op FROM "stock"."Operacion" WHERE "id" = NEW."operacionId";

  IF 'EN_EVENTO' IN (NEW."desde", NEW."hacia") AND op."eventoId" IS NULL THEN
    RAISE EXCEPTION 'STOCK_SIN_EVENTO: el movimiento necesita un evento';
  END IF;
  IF NEW."desde" = 'EXTERIOR' THEN
    RETURN NULL;
  END IF;

  -- Si dos personas mueven el mismo producto a la vez, la segunda espera y ve el resultado de la primera.
  PERFORM pg_advisory_xact_lock(hashtext('stock.Producto'), NEW."productoId");

  -- Lo que ya se llevaron se tiene que poder anotar aunque las cuentas no den:
  -- queda un disponible negativo para que lo revise un administrador.
  IF op."declaradaTarde" AND NEW."desde" = 'DISPONIBLE' THEN
    RETURN NULL;
  END IF;

  -- Lo que está en un evento (o falta de un evento) se cuenta por separado para cada uno.
  SELECT coalesce(sum(CASE WHEN m."hacia" = NEW."desde" THEN m."cantidad" ELSE 0 END), 0)
       - coalesce(sum(CASE WHEN m."desde" = NEW."desde" THEN m."cantidad" ELSE 0 END), 0)
    INTO saldo
    FROM "stock"."Movimiento" m
    JOIN "stock"."Operacion" o ON o."id" = m."operacionId"
   WHERE m."productoId" = NEW."productoId"
     AND m."contenedorId" IS NOT DISTINCT FROM NEW."contenedorId"
     AND (NEW."desde" NOT IN ('EN_EVENTO', 'FALTANTE') OR o."eventoId" IS NOT DISTINCT FROM op."eventoId");

  -- "Quedó en el lugar" no cambia de ubicación, pero tampoco puede ser más de lo que hay.
  IF NEW."desde" = NEW."hacia" THEN
    saldo := saldo - NEW."cantidad";
  END IF;
  IF saldo < 0 THEN
    RAISE EXCEPTION 'STOCK_INSUFICIENTE: producto %, faltan % en %', NEW."productoId", -saldo, NEW."desde";
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER "Movimiento_controlar_existencia" AFTER INSERT ON "stock"."Movimiento"
  FOR EACH ROW EXECUTE FUNCTION "stock"."controlar_existencia"();

-- ── Verificar es tarea de otra persona ──────────────────────────────────────

CREATE FUNCTION "stock"."verifica_otra_persona"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."usuarioId" = (SELECT "usuarioId" FROM "stock"."Operacion" WHERE "id" = NEW."operacionId") THEN
    RAISE EXCEPTION 'STOCK_MISMA_PERSONA: no se puede verificar una operación propia';
  END IF;
  NEW."fecha" := now();
  RETURN NEW;
END $$;
CREATE TRIGGER "Verificacion_otra_persona" BEFORE INSERT ON "stock"."Verificacion"
  FOR EACH ROW EXECUTE FUNCTION "stock"."verifica_otra_persona"();

-- ── Un reclamo entra pendiente y se decide una sola vez ─────────────────────

CREATE FUNCTION "stock"."reclamo_una_decision"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW."estado" := 'PENDIENTE';
    NEW."fecha" := now();
    NEW."resueltoPorId" := NULL;
    NEW."decision" := NULL;
    NEW."resueltoEn" := NULL;
    RETURN NEW;
  END IF;
  IF OLD."estado" <> 'PENDIENTE' THEN
    RAISE EXCEPTION 'STOCK_RECLAMO_RESUELTO: el reclamo % ya se decidió', OLD."id";
  END IF;
  IF (NEW."id", NEW."movimientoId", NEW."usuarioId", NEW."cantidad", NEW."motivo", NEW."fecha")
     IS DISTINCT FROM (OLD."id", OLD."movimientoId", OLD."usuarioId", OLD."cantidad", OLD."motivo", OLD."fecha") THEN
    RAISE EXCEPTION 'STOCK_SOLO_AGREGAR: lo que dijo quien reclamó no se puede cambiar';
  END IF;
  IF NEW."estado" = 'PENDIENTE' OR NEW."resueltoPorId" IS NULL OR length(trim(coalesce(NEW."decision", ''))) = 0 THEN
    RAISE EXCEPTION 'STOCK_RECLAMO_INCOMPLETO: hace falta la decisión, el motivo y quién decide';
  END IF;
  NEW."resueltoEn" := now();
  RETURN NEW;
END $$;
CREATE TRIGGER "Reclamo_una_decision" BEFORE INSERT OR UPDATE ON "stock"."Reclamo"
  FOR EACH ROW EXECUTE FUNCTION "stock"."reclamo_una_decision"();

-- ── Vistas ──────────────────────────────────────────────────────────────────

-- Cuántas unidades hay en cada lugar.
CREATE VIEW "stock"."Existencia" AS
SELECT "productoId", "contenedorId", "ubicacion", sum("cantidad")::integer AS "cantidad"
  FROM (
    SELECT "productoId", "contenedorId", "hacia" AS "ubicacion", "cantidad" FROM "stock"."Movimiento"
    UNION ALL
    SELECT "productoId", "contenedorId", "desde", -"cantidad" FROM "stock"."Movimiento"
  ) x
 WHERE "ubicacion" <> 'EXTERIOR'
 GROUP BY 1, 2, 3
HAVING sum("cantidad") <> 0;

-- Qué tiene pendiente cada evento: lo que sigue afuera y lo que no aparece.
CREATE VIEW "stock"."PendienteEvento" AS
SELECT o."eventoId", x."productoId", x."contenedorId", x."ubicacion", sum(x."cantidad")::integer AS "cantidad"
  FROM (
    SELECT "operacionId", "productoId", "contenedorId", "hacia" AS "ubicacion", "cantidad" FROM "stock"."Movimiento"
    UNION ALL
    SELECT "operacionId", "productoId", "contenedorId", "desde", -"cantidad" FROM "stock"."Movimiento"
  ) x
  JOIN "stock"."Operacion" o ON o."id" = x."operacionId"
 WHERE x."ubicacion" IN ('EN_EVENTO', 'FALTANTE') AND o."eventoId" IS NOT NULL
 GROUP BY 1, 2, 3, 4
HAVING sum(x."cantidad") <> 0;

-- ── Resultados iniciales ────────────────────────────────────────────────────

INSERT INTO "stock"."Resultado" ("nombre", "destino", "cierraPendiente", "exigeNota", "soloConsumibles", "orden") VALUES
  ('Devuelto',              'DISPONIBLE',   true,  false, false, 1),
  ('Se gastó',              'BAJA',         true,  false, true,  2),
  ('Se rompió',             'FUERA_DE_USO', true,  true,  false, 3),
  ('Volvió mojado o sucio', 'POR_LIMPIAR' , true,  false, false, 4),
  ('Quedó en el lugar',     'EN_EVENTO',    false, true,  false, 5),
  ('No aparece',            'FALTANTE',     false, true,  false, 6),
  ('Otro',                  'FUERA_DE_USO', false, true,  false, 7);
