import { stock, type Tx } from "@/lib/base";
import { ErrorDeNegocio } from "@/lib/errores";
import { registrar } from "@/modulos/auditoria";
import { crearProducto, type DatosProducto } from "@/modulos/catalogo";
import type { UsuarioStock } from "@/modulos/identidad";
import * as movimientos from "@/modulos/movimientos";

// Altas, bajas y arreglos del administrador sobre lo que hay en el depósito.

const nombreDe = async (tx: Tx, id: number) => {
  const p = await tx.producto.findUnique({ where: { id }, select: { nombre: true } });
  if (!p) throw new ErrorDeNegocio("El producto ya no existe.");
  return p.nombre;
};

export const darDeAlta = (quien: UsuarioStock, datos: DatosProducto, cantidad: number) =>
  stock.$transaction(async (tx) => {
    const producto = await crearProducto(tx, quien, datos);
    if (cantidad > 0) await cambiarCantidad(tx, quien, producto.id, null, cantidad, "Alta del producto");
    return producto.id;
  });

async function cambiarCantidad(tx: Tx, quien: UsuarioStock, productoId: number, contenedorId: number | null, diferencia: number, motivo: string) {
  const cantidad = Math.abs(diferencia);
  await movimientos.guardar(tx, quien, {
    tipo: diferencia > 0 ? "ALTA" : "AJUSTE",
    motivo,
    movimientos: [{ productoId, contenedorId, cantidad, ...(diferencia > 0 ? ({ desde: "EXTERIOR", hacia: "DISPONIBLE" } as const) : ({ desde: "DISPONIBLE", hacia: "BAJA" } as const)) }],
  });
  await registrar(tx, quien, {
    accion: diferencia > 0 ? "stock.cantidad.sumar" : "stock.cantidad.restar",
    entidad: "producto",
    entidadId: productoId,
    detalle: { producto: await nombreDe(tx, productoId), ...(contenedorId ? { caja: await nombreDe(tx, contenedorId) } : {}), cantidad, motivo },
  });
}

/** Suma lo que se compró o apareció, o da de baja lo que no va a volver. */
export const ajustarCantidad = (quien: UsuarioStock, productoId: number, contenedorId: number | null, diferencia: number, motivo: string) =>
  stock.$transaction((tx) => cambiarCantidad(tx, quien, productoId, contenedorId, diferencia, motivo));

/** Pone algo nuevo adentro de una caja, sacándolo de lo suelto o como compra. */
export const agregarPieza = (quien: UsuarioStock, cajaId: number, nombre: string, cantidad: number, origen: "suelto" | "nuevo") =>
  stock.$transaction(async (tx) => {
    const caja = await tx.producto.findUnique({ where: { id: cajaId }, include: { categoria: true } });
    if (!caja) throw new ErrorDeNegocio("La caja ya no existe.");
    let pieza = await tx.producto.findUnique({ where: { nombre } });
    if (!pieza) {
      if (origen === "suelto") throw new ErrorDeNegocio(`No hay ningún producto suelto que se llame "${nombre}".`);
      pieza = await crearProducto(tx, quien, { nombre, descripcion: null, categoria: "Accesorios", consumible: false });
    }
    if (pieza.id === cajaId) throw new ErrorDeNegocio("Una caja no puede ir adentro de sí misma.");
    await tx.composicion.upsert({
      where: { contenedorId_contenidoId: { contenedorId: cajaId, contenidoId: pieza.id } },
      create: { contenedorId: cajaId, contenidoId: pieza.id, cantidad },
      update: { cantidad: { increment: cantidad } },
    });
    if (origen === "suelto") {
      // El control de la base mira "desde": sacar de lo suelto falla si no alcanza.
      await movimientos.guardar(tx, quien, {
        tipo: "AJUSTE",
        motivo: `Pasa a ${caja.nombre}`,
        movimientos: [
          { productoId: pieza.id, contenedorId: null, cantidad, desde: "DISPONIBLE", hacia: "EXTERIOR" },
          { productoId: pieza.id, contenedorId: cajaId, cantidad, desde: "EXTERIOR", hacia: "DISPONIBLE" },
        ],
      });
    } else {
      await movimientos.guardar(tx, quien, {
        tipo: "ALTA",
        motivo: `Nuevo en ${caja.nombre}`,
        movimientos: [{ productoId: pieza.id, contenedorId: cajaId, cantidad, desde: "EXTERIOR", hacia: "DISPONIBLE" }],
      });
    }
    await registrar(tx, quien, { accion: "stock.caja.agregar", entidad: "producto", entidadId: cajaId, detalle: { caja: caja.nombre, producto: pieza.nombre, cantidad, origen } });
  });

/** La pieza deja de ser parte de la caja: lo que había pasa a estar suelto. */
export const sacarPieza = (quien: UsuarioStock, cajaId: number, productoId: number) =>
  stock.$transaction(async (tx) => {
    const hay = (await movimientos.existencias(tx)).filter((e) => e.productoId === productoId && e.contenedorId === cajaId && e.ubicacion !== "BAJA");
    if (hay.some((e) => e.ubicacion !== "DISPONIBLE")) throw new ErrorDeNegocio("Parte de eso está en un evento o sin resolver: esperá a que vuelva.");
    const cantidad = hay[0]?.cantidad ?? 0;
    if (cantidad > 0) {
      await movimientos.guardar(tx, quien, {
        tipo: "AJUSTE",
        motivo: "Sale de la caja",
        movimientos: [
          { productoId, contenedorId: cajaId, cantidad, desde: "DISPONIBLE", hacia: "EXTERIOR" },
          { productoId, contenedorId: null, cantidad, desde: "EXTERIOR", hacia: "DISPONIBLE" },
        ],
      });
    }
    await tx.composicion.delete({ where: { contenedorId_contenidoId: { contenedorId: cajaId, contenidoId: productoId } } });
    await registrar(tx, quien, { accion: "stock.caja.sacar", entidad: "producto", entidadId: cajaId, detalle: { caja: await nombreDe(tx, cajaId), producto: await nombreDe(tx, productoId), cantidad } });
  });

/** Lo mojado ya está listo o apareció roto al limpiarlo; lo roto se arregló o se descarta. */
export const recuperar = (
  quien: UsuarioStock,
  pieza: { productoId: number; contenedorId: number | null; cantidad: number },
  desde: "POR_LIMPIAR" | "FUERA_DE_USO",
  hacia: "DISPONIBLE" | "BAJA" | "FUERA_DE_USO",
  nota: string | null,
) =>
  stock.$transaction(async (tx) => {
    await movimientos.guardar(tx, quien, { tipo: "RESOLUCION", motivo: nota, movimientos: [{ ...pieza, desde, hacia, nota }] });
    await registrar(tx, quien, {
      accion:
        hacia === "BAJA"
          ? "stock.roto.descartar"
          : hacia === "FUERA_DE_USO"
            ? "stock.limpieza.roto"
            : desde === "POR_LIMPIAR"
              ? "stock.limpieza.listo"
              : "stock.roto.arreglado",
      entidad: "producto",
      entidadId: pieza.productoId,
      detalle: { producto: await nombreDe(tx, pieza.productoId), cantidad: pieza.cantidad, ...(nota ? { nota } : {}) },
    });
  });
