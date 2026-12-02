-- Visitas a la web (analíticas del sitio público, sin cookies ni datos personales).
CREATE TABLE "Evento" (
    "id" SERIAL NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dia" DATE NOT NULL,
    "tipo" TEXT NOT NULL,
    "visitante" TEXT NOT NULL,
    "pagina" TEXT,
    "detalle" TEXT,
    "origen" TEXT,

    CONSTRAINT "Evento_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Evento_dia_tipo_idx" ON "Evento"("dia", "tipo");
