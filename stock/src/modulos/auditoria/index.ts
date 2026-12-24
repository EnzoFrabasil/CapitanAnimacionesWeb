import type { Tx } from "@/lib/base";

export interface Quien {
  id: number;
  email: string;
}

export interface Hecho {
  /** "stock.evento.crear", "stock.producto.editar", etc. */
  accion: string;
  entidad: string;
  entidadId: string | number;
  detalle?: Record<string, unknown>;
}

/**
 * Anota quién hizo qué, en la misma transacción que el cambio: si no se puede
 * registrar, el cambio tampoco se guarda. La tabla es de la web, por eso SQL.
 */
export async function registrar(tx: Tx, quien: Quien, hecho: Hecho): Promise<void> {
  await tx.$executeRaw`
    INSERT INTO "public"."Registro" ("fecha", "usuarioId", "usuarioEmail", "accion", "entidad", "entidadId", "detalle")
    VALUES (now() AT TIME ZONE 'UTC', ${quien.id}, ${quien.email}, ${hecho.accion}, ${hecho.entidad}, ${String(hecho.entidadId)}, ${JSON.stringify(hecho.detalle ?? {})}::jsonb)`;
}

/** Solo lo que cambió: { campo: { antes, despues } }. */
export function diferencias<T extends Record<string, unknown>>(antes: T, despues: T) {
  const cambios: Record<string, { antes: unknown; despues: unknown }> = {};
  for (const campo of Object.keys(despues)) {
    if (JSON.stringify(antes[campo] ?? null) !== JSON.stringify(despues[campo] ?? null)) {
      cambios[campo] = { antes: antes[campo] ?? null, despues: despues[campo] ?? null };
    }
  }
  return cambios;
}
