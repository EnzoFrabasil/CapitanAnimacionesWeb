import { stock, type Tx } from "@/lib/base";
import { ErrorDeNegocio } from "@/lib/errores";
import { diferencias, registrar } from "@/modulos/auditoria";
import type { UsuarioStock } from "@/modulos/identidad";

// Productos, categorías, fotos y qué debería tener cada caja. Las cantidades no
// están acá: las maneja el módulo de movimientos.

export interface DatosProducto {
  nombre: string;
  descripcion: string | null;
  categoria: string;
  consumible: boolean;
}

const idDeCategoria = async (tx: Tx, nombre: string) =>
  (await tx.categoria.upsert({ where: { nombre }, create: { nombre }, update: {}, select: { id: true } })).id;

export async function crearProducto(tx: Tx, quien: UsuarioStock, { categoria, ...datos }: DatosProducto) {
  const producto = await tx.producto.create({ data: { ...datos, categoriaId: await idDeCategoria(tx, categoria) } });
  await registrar(tx, quien, { accion: "stock.producto.crear", entidad: "producto", entidadId: producto.id, detalle: { ...datos, categoria } });
  return producto;
}

export const editarProducto = (quien: UsuarioStock, id: number, { categoria, ...datos }: DatosProducto) =>
  stock.$transaction(async (tx) => {
    const antes = await tx.producto.findUnique({ where: { id }, include: { categoria: true } });
    if (!antes) throw new ErrorDeNegocio("El producto ya no existe.");
    const cambios = diferencias(
      { nombre: antes.nombre, descripcion: antes.descripcion, consumible: antes.consumible, categoria: antes.categoria.nombre },
      { nombre: datos.nombre, descripcion: datos.descripcion, consumible: datos.consumible, categoria },
    );
    if (Object.keys(cambios).length === 0) return;
    await tx.producto.update({ where: { id }, data: { ...datos, categoriaId: await idDeCategoria(tx, categoria) } });
    await registrar(tx, quien, { accion: "stock.producto.editar", entidad: "producto", entidadId: id, detalle: { producto: antes.nombre, cambios } });
  });

/** Cambia la foto de referencia, o la quita con null. */
export const cambiarFoto = (quien: UsuarioStock, id: number, foto: { tipo: string; datos: Uint8Array<ArrayBuffer> } | null) =>
  stock.$transaction(async (tx) => {
    const antes = await tx.producto.findUnique({ where: { id }, select: { nombre: true, fotoId: true } });
    if (!antes) throw new ErrorDeNegocio("El producto ya no existe.");
    const nueva = foto ? await tx.imagen.create({ data: foto, select: { id: true } }) : null;
    await tx.producto.update({ where: { id }, data: { fotoId: nueva?.id ?? null } });
    if (antes.fotoId) await tx.imagen.delete({ where: { id: antes.fotoId } });
    await registrar(tx, quien, { accion: nueva ? "stock.producto.foto" : "stock.producto.quitarFoto", entidad: "producto", entidadId: id, detalle: { producto: antes.nombre } });
  });

/** Los productos con historial no se borran: se dejan de usar, y se pueden recuperar. */
export const cambiarActivo = (quien: UsuarioStock, id: number, activo: boolean) =>
  stock.$transaction(async (tx) => {
    const producto = await tx.producto.findUnique({ where: { id }, select: { nombre: true } });
    if (!producto) throw new ErrorDeNegocio("El producto ya no existe.");
    if (!activo) {
      const reserva = await tx.reserva.findFirst({
        where: { OR: [{ productoId: id }, { contenedorId: id }], evento: { estado: "PLANIFICADO" } },
        include: { evento: true },
      });
      if (reserva) throw new ErrorDeNegocio(`Está reservado para ${reserva.evento.nombre}: sacalo de ahí primero.`);
      const [afuera] = await tx.$queryRaw<unknown[]>`
        SELECT 1 FROM "stock"."Existencia" WHERE ("productoId" = ${id} OR "contenedorId" = ${id}) AND "ubicacion" = 'EN_EVENTO' LIMIT 1`;
      if (afuera) throw new ErrorDeNegocio("Está en un evento: esperá a que vuelva.");
    }
    await tx.producto.update({ where: { id }, data: { activo } });
    await registrar(tx, quien, { accion: activo ? "stock.producto.recuperar" : "stock.producto.eliminar", entidad: "producto", entidadId: id, detalle: { producto: producto.nombre } });
  });
