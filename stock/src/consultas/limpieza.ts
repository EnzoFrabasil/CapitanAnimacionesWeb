import "server-only";
import { stock } from "@/lib/base";
import { clave } from "@/modulos/catalogo/composite";
import { existencias } from "@/modulos/movimientos";

export async function cuantoPorLimpiar(): Promise<number> {
  const [fila] = await stock.$queryRaw<{ n: number }[]>`SELECT count(*)::integer AS n FROM "stock"."Existencia" WHERE "ubicacion" = 'POR_LIMPIAR'`;
  return fila.n;
}

/** Lo que espera limpieza: primero lo que ya está reservado para un evento, por fecha. */
export async function porLimpiar() {
  const sucio = (await existencias(stock)).filter((e) => e.ubicacion === "POR_LIMPIAR");
  if (sucio.length === 0) return [];
  const ids = [...new Set(sucio.flatMap((e) => [e.productoId, ...(e.contenedorId ? [e.contenedorId] : [])]))];
  const [productos, llegadas, reservas] = await Promise.all([
    stock.producto.findMany({ where: { id: { in: ids } }, select: { id: true, nombre: true, fotoId: true } }),
    stock.movimiento.findMany({ where: { productoId: { in: ids }, hacia: "POR_LIMPIAR" }, include: { operacion: { include: { evento: true } } }, orderBy: { id: "desc" } }),
    stock.reserva.findMany({
      where: { evento: { estado: "PLANIFICADO", fin: { gt: new Date() } }, productoId: { in: ids } },
      include: { evento: true },
      orderBy: { evento: { inicio: "asc" } },
    }),
  ]);
  const porId = new Map(productos.map((p) => [p.id, p]));
  return sucio
    .map((e) => {
      const misma = (x: { productoId: number; contenedorId: number | null }) => x.productoId === e.productoId && x.contenedorId === e.contenedorId;
      const llegada = llegadas.find(misma);
      const loNecesita = reservas.find((r) => misma(r) || (e.contenedorId !== null && r.productoId === e.contenedorId && r.contenedorId === null));
      return {
        clave: clave(e.productoId, e.contenedorId),
        productoId: e.productoId,
        contenedorId: e.contenedorId,
        cantidad: e.cantidad,
        nombre: porId.get(e.productoId)?.nombre ?? "",
        fotoId: porId.get(e.productoId)?.fotoId ?? null,
        caja: e.contenedorId ? (porId.get(e.contenedorId)?.nombre ?? null) : null,
        nota: llegada?.nota ?? null,
        trajo: llegada?.operacion.usuarioId ?? null,
        desde: llegada?.operacion.cargadaEn ?? null,
        evento: llegada?.operacion.evento ?? null,
        loNecesita: loNecesita?.evento ?? null,
      };
    })
    .sort((a, b) => (a.loNecesita?.inicio.getTime() ?? Infinity) - (b.loNecesita?.inicio.getTime() ?? Infinity) || a.nombre.localeCompare(b.nombre));
}

export const ultimasLimpiezas = () =>
  stock.movimiento.findMany({ where: { desde: "POR_LIMPIAR" }, include: { producto: true, operacion: true }, orderBy: { id: "desc" }, take: 20 });
