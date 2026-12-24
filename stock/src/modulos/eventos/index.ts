import type { EventoStock } from "@/generated/prisma/client";
import type { Tx } from "@/lib/base";
import { ErrorDeNegocio } from "@/lib/errores";
import { diferencias, registrar, type Quien } from "@/modulos/auditoria";
import { siguiente, type Accion } from "./estados";

export { NOMBRE_ESTADO } from "./estados";

export interface DatosEvento {
  nombre: string;
  inicio: Date;
  fin: Date;
  cliente: string | null;
  direccion: string | null;
}

/** Lee el evento y lo traba hasta terminar la transacción: dos personas no lo cambian a la vez. */
export async function tomar(tx: Tx, id: number): Promise<EventoStock> {
  await tx.$queryRaw`SELECT 1 FROM "stock"."EventoStock" WHERE "id" = ${id} FOR UPDATE`;
  const evento = await tx.eventoStock.findUnique({ where: { id } });
  if (!evento) throw new ErrorDeNegocio("El evento ya no existe.");
  return evento;
}

export async function crear(tx: Tx, quien: Quien, datos: DatosEvento) {
  const evento = await tx.eventoStock.create({ data: { ...datos, creadoPorId: quien.id } });
  await registrar(tx, quien, { accion: "stock.evento.crear", entidad: "evento", entidadId: evento.id, detalle: { ...datos } });
  return evento;
}

/** Devuelve el evento ya cambiado, y si cambió el horario. */
export async function editar(tx: Tx, quien: Quien, evento: EventoStock, datos: DatosEvento) {
  if (evento.estado === "CERRADO" || evento.estado === "CANCELADO") throw new ErrorDeNegocio("Un evento terminado no se puede editar.");
  const { nombre, inicio, fin, cliente, direccion } = evento;
  const cambios = diferencias({ nombre, inicio, fin, cliente, direccion }, { ...datos });
  if (Object.keys(cambios).length === 0) return { evento, cambioHorario: false };
  const nuevo = await tx.eventoStock.update({ where: { id: evento.id }, data: datos });
  await registrar(tx, quien, { accion: "stock.evento.editar", entidad: "evento", entidadId: evento.id, detalle: { evento: evento.nombre, cambios } });
  return { evento: nuevo, cambioHorario: "inicio" in cambios || "fin" in cambios };
}

export async function pasarA(tx: Tx, quien: Quien, evento: EventoStock, accion: Accion, motivo?: string) {
  const estado = siguiente(evento.estado, accion);
  if (estado === evento.estado) return evento;
  const nuevo = await tx.eventoStock.update({ where: { id: evento.id }, data: { estado } });
  await registrar(tx, quien, {
    accion: "stock.evento.estado",
    entidad: "evento",
    entidadId: evento.id,
    detalle: { evento: evento.nombre, antes: evento.estado, despues: estado, ...(motivo ? { motivo } : {}) },
  });
  return nuevo;
}
