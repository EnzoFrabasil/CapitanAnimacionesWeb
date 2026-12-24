import type { TipoOperacion, Ubicacion } from "@/generated/prisma/enums";
import type { Tx } from "@/lib/base";
import type { Quien } from "@/modulos/auditoria";
import { clave, type Pieza } from "@/modulos/catalogo/composite";

// Único módulo que escribe operaciones y movimientos. Solo agrega: la base
// rechaza editar o borrar, y también mover más de lo que hay.

export interface Existencia extends Pieza {
  ubicacion: Ubicacion;
}

export interface Pendiente extends Pieza {
  eventoId: number;
  ubicacion: "EN_EVENTO" | "FALTANTE";
}

export interface NuevoMovimiento extends Pieza {
  desde: Ubicacion;
  hacia: Ubicacion;
  resultadoId?: number;
  nota?: string | null;
  corrigeId?: number;
}

export interface NuevaOperacion {
  tipo: TipoOperacion;
  eventoId?: number;
  motivo?: string | null;
  ocurrioEn?: Date;
  declaradaTarde?: boolean;
  movimientos: NuevoMovimiento[];
}

export const existencias = (tx: Tx) =>
  tx.$queryRaw<Existencia[]>`SELECT "productoId", "contenedorId", "ubicacion"::text AS "ubicacion", "cantidad" FROM "stock"."Existencia"`;

export const pendientesDeTodos = (tx: Tx) =>
  tx.$queryRaw<Pendiente[]>`SELECT "eventoId", "productoId", "contenedorId", "ubicacion"::text AS "ubicacion", "cantidad" FROM "stock"."PendienteEvento"`;

export const pendientesDe = (tx: Tx, eventoId: number) =>
  tx.$queryRaw<Pendiente[]>`
    SELECT "eventoId", "productoId", "contenedorId", "ubicacion"::text AS "ubicacion", "cantidad"
    FROM "stock"."PendienteEvento" WHERE "eventoId" = ${eventoId}`;

export async function guardar(tx: Tx, quien: Quien, { movimientos, ...operacion }: NuevaOperacion) {
  const nueva = await tx.operacion.create({ data: { ...operacion, usuarioId: quien.id } });
  // Siempre en el mismo orden, para que dos operaciones a la vez no se traben entre sí.
  const ordenados = [...movimientos].sort((a, b) => a.productoId - b.productoId);
  await tx.movimiento.createMany({ data: ordenados.map((m) => ({ ...m, operacionId: nueva.id })) });
  return nueva;
}

/** Lo que tuvo como resultado "Quedó en el lugar": sigue afuera, pero ya está declarado. */
export async function declaradosAfuera(tx: Tx, eventoId: number): Promise<Set<string>> {
  const filas = await tx.movimiento.findMany({
    where: { operacion: { eventoId }, desde: "EN_EVENTO", hacia: "EN_EVENTO" },
    select: { productoId: true, contenedorId: true },
  });
  return new Set(filas.map((f) => clave(f.productoId, f.contenedorId)));
}

/** El último movimiento de salida de esa pieza en el evento, para asociarle un reclamo. */
export const ultimaSalida = (tx: Tx, eventoId: number, productoId: number, contenedorId: number | null) =>
  tx.movimiento.findFirst({ where: { operacion: { eventoId, tipo: "SALIDA" }, productoId, contenedorId }, orderBy: { id: "desc" } });
