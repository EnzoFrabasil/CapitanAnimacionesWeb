import { stock } from "@/lib/base";
import { ErrorDeNegocio } from "@/lib/errores";
import { registrar } from "@/modulos/auditoria";
import type { UsuarioStock } from "@/modulos/identidad";
import * as movimientos from "@/modulos/movimientos";

/** Otra persona confirma (o no) lo que se cargó. La base rechaza verificar lo propio. */
export const verificar = (quien: UsuarioStock, operacionId: number, coincide: boolean, nota: string | null) =>
  stock.$transaction(async (tx) => {
    if (!coincide && !nota) throw new ErrorDeNegocio("Contá qué es lo que no coincide.");
    const operacion = await tx.operacion.findUnique({ where: { id: operacionId }, include: { evento: true } });
    if (!operacion?.evento) throw new ErrorDeNegocio("Esa operación no existe.");
    if (await tx.verificacion.findFirst({ where: { operacionId, usuarioId: quien.id } })) throw new ErrorDeNegocio("Ya lo verificaste.");
    await tx.verificacion.create({ data: { operacionId, usuarioId: quien.id, coincide, nota } });
    await registrar(tx, quien, {
      accion: "stock.operacion.verificar",
      entidad: "evento",
      entidadId: operacion.evento.id,
      detalle: { evento: operacion.evento.nombre, operacion: operacionId, tipo: operacion.tipo, coincide, nota },
    });
  });

/** Aceptado: fue un error de carga y vuelve a estar disponible. Rechazado: es una pérdida. */
export const resolverReclamo = (quien: UsuarioStock, reclamoId: number, aceptado: boolean, decision: string) =>
  stock.$transaction(async (tx) => {
    const reclamo = await tx.reclamo.findUnique({
      where: { id: reclamoId },
      include: { movimiento: { include: { operacion: { include: { evento: true } }, producto: true } } },
    });
    if (!reclamo?.movimiento.operacion.evento) throw new ErrorDeNegocio("Ese reclamo no existe.");
    if (reclamo.usuarioId === quien.id) throw new ErrorDeNegocio("No podés resolver un reclamo tuyo: tiene que hacerlo otro administrador.");
    const { movimiento } = reclamo;
    const evento = movimiento.operacion.evento!;
    await tx.reclamo.update({ where: { id: reclamoId }, data: { estado: aceptado ? "ACEPTADO" : "RECHAZADO", resueltoPorId: quien.id, decision } });
    await movimientos.guardar(tx, quien, {
      tipo: aceptado ? "CORRECCION" : "RESOLUCION",
      eventoId: evento.id,
      motivo: decision,
      movimientos: [
        {
          productoId: movimiento.productoId,
          contenedorId: movimiento.contenedorId,
          cantidad: reclamo.cantidad,
          desde: "FALTANTE",
          hacia: aceptado ? "DISPONIBLE" : "BAJA",
          corrigeId: movimiento.id,
          nota: decision,
        },
      ],
    });
    await registrar(tx, quien, {
      accion: aceptado ? "stock.reclamo.aceptar" : "stock.reclamo.rechazar",
      entidad: "evento",
      entidadId: evento.id,
      detalle: { evento: evento.nombre, producto: movimiento.producto.nombre, cantidad: reclamo.cantidad, motivo: reclamo.motivo, decision },
    });
  });
