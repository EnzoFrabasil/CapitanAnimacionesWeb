import "server-only";
import { notFound } from "next/navigation";
import { identidad, stock } from "@/lib/base";
import { pendientesDe } from "@/modulos/movimientos";

export async function eventoONada(id: string) {
  const evento = /^\d{1,9}$/.test(id) ? await stock.eventoStock.findUnique({ where: { id: Number(id) } }) : null;
  if (!evento) notFound();
  return evento;
}

/** Nombre de cada usuario, para mostrar quién hizo cada cosa. */
export async function quienes(ids: readonly (number | null)[]) {
  const usuarios = await identidad.usuario.findMany({ where: { id: { in: [...new Set(ids.filter((i) => i !== null))] } }, select: { id: true, nombre: true } });
  const nombres = new Map(usuarios.map((u) => [u.id, u.nombre]));
  return (id: number | null) => (id === null ? "" : (nombres.get(id) ?? "Alguien"));
}

export async function pendientesConNombre(eventoId: number) {
  const filas = await pendientesDe(stock, eventoId);
  const ids = filas.flatMap((f) => [f.productoId, ...(f.contenedorId ? [f.contenedorId] : [])]);
  const productos = new Map((await stock.producto.findMany({ where: { id: { in: ids } }, include: { _count: { select: { contenido: true } } } })).map((p) => [p.id, p]));
  return filas
    .map((f) => ({
      ...f,
      nombre: productos.get(f.productoId)?.nombre ?? "",
      caja: f.contenedorId ? (productos.get(f.contenedorId)?.nombre ?? null) : null,
      fotoId: productos.get(f.productoId)?.fotoId ?? null,
      consumible: productos.get(f.productoId)?.consumible ?? false,
      esCaja: (productos.get(f.productoId)?._count.contenido ?? 0) > 0,
    }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre));
}

export const operacionesDe = (eventoId: number) =>
  stock.operacion.findMany({
    where: { eventoId },
    include: { movimientos: { include: { producto: true, contenedor: true, resultado: true, reclamos: true }, orderBy: { id: "asc" } }, verificaciones: true },
    orderBy: { id: "desc" },
  });
