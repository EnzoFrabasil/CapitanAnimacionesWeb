-- Papelera de inscriptos eliminados (se pueden restaurar durante 30 días).
CREATE TABLE "PapeleraInscripto" (
    "id" SERIAL NOT NULL,
    "eliminadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "eliminadoPor" TEXT,
    "temporadaId" INTEGER NOT NULL,
    "nombre" TEXT NOT NULL,
    "dni" TEXT NOT NULL,
    "inscripcionNumero" INTEGER NOT NULL,
    "datos" JSONB NOT NULL,

    CONSTRAINT "PapeleraInscripto_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "PapeleraInscripto_eliminadoEn_idx" ON "PapeleraInscripto"("eliminadoEn");
