import "server-only";
import { refresh } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { mensajeDeError } from "./errores";

export type Resultado = { ok: true; mensaje?: string } | { ok: false; error: string };

/** Corre una acción y convierte los errores en un mensaje para mostrar. */
export async function ejecutar(hacer: () => Promise<string | void>): Promise<Resultado> {
  try {
    const mensaje = await hacer();
    refresh();
    return { ok: true, mensaje: mensaje || undefined };
  } catch (e) {
    unstable_rethrow(e);
    if (e instanceof z.ZodError) return { ok: false, error: e.issues[0]?.message ?? "Revisá los datos." };
    const error = mensajeDeError(e);
    if (!error) console.error("Error inesperado:", e);
    return { ok: false, error: error ?? "Algo falló y no se guardó nada. Probá de nuevo." };
  }
}

export const idValido = z.coerce.number().int().positive();
export const texto = (falta: string, maximo = 200) => z.string().trim().min(1, falta).max(maximo, `Hasta ${maximo} caracteres.`);
export const textoOpcional = (maximo = 300) =>
  z
    .string()
    .trim()
    .max(maximo, `Hasta ${maximo} caracteres.`)
    .nullish()
    .transform((t) => t || null);
export const pieza = z.object({
  productoId: idValido,
  contenedorId: idValido.nullable(),
  cantidad: z.number().int("Usá números enteros.").min(0).max(9999),
});
