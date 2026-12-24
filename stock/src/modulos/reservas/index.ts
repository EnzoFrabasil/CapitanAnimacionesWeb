import type { EventoStock } from "@/generated/prisma/client";
import type { Tx } from "@/lib/base";
import { ErrorDeNegocio } from "@/lib/errores";
import { registrar, type Quien } from "@/modulos/auditoria";
import { armar, clave, type Pieza } from "@/modulos/catalogo/composite";
import { existencias, pendientesDeTodos, type Existencia } from "@/modulos/movimientos";
import { avisoPara, calcular, HORAS_DE_LIMPIEZA, type Disponibilidad, type Uso } from "./disponibilidad";

export interface Panorama {
  de(productoId: number, contenedorId: number | null): Disponibilidad;
  existencias: Existencia[];
}

/** Qué se puede elegir para un evento, según lo que hay y lo que usan los demás. */
export async function panorama(tx: Tx, evento: Pick<EventoStock, "id" | "inicio" | "fin">, ahora = new Date()): Promise<Panorama> {
  const [hay, afuera, reservas, enCurso] = [
    await existencias(tx),
    await pendientesDeTodos(tx),
    await tx.reserva.findMany({
      where: { evento: { estado: "PLANIFICADO", id: { not: evento.id }, fin: { gt: new Date(evento.inicio.getTime() - 86_400_000) } } },
      include: { evento: { select: { id: true, nombre: true, inicio: true, fin: true } } },
    }),
    await tx.eventoStock.findMany({ where: { estado: { in: ["EN_CURSO", "CON_PENDIENTES"] } }, select: { id: true, nombre: true, inicio: true, fin: true } }),
  ];

  const listoParaEsaFecha = evento.inicio.getTime() - ahora.getTime() > HORAS_DE_LIMPIEZA * 3_600_000;
  const total = new Map<string, Pieza>();
  for (const e of hay) {
    // Lo que está en un evento cuenta: va a volver. Lo roto o perdido, no.
    if (e.ubicacion === "DISPONIBLE" || e.ubicacion === "EN_EVENTO" || (e.ubicacion === "POR_LIMPIAR" && listoParaEsaFecha)) {
      const k = clave(e.productoId, e.contenedorId);
      const previa = total.get(k);
      total.set(k, { productoId: e.productoId, contenedorId: e.contenedorId, cantidad: (previa?.cantidad ?? 0) + e.cantidad });
    }
  }
  const filas = [...total.values()];

  const usos = new Map<string, Uso[]>();
  const usar = (p: Pieza, ev: Omit<Uso, "eventoId" | "cantidad"> & { id: number }) => {
    const k = clave(p.productoId, p.contenedorId);
    const lista = usos.get(k) ?? [];
    const previo = lista.find((u) => u.eventoId === ev.id);
    if (previo) previo.cantidad += p.cantidad;
    else lista.push({ eventoId: ev.id, nombre: ev.nombre, inicio: ev.inicio, fin: ev.fin, cantidad: p.cantidad });
    usos.set(k, lista);
  };
  for (const r of reservas) {
    // Reservar un tupper ocupa también lo que tiene adentro.
    for (const p of armar(r.productoId, r.contenedorId, filas).piezas(r.cantidad)) usar(p, r.evento);
  }
  const eventos = new Map(enCurso.map((e) => [e.id, e]));
  for (const p of afuera) {
    const ev = eventos.get(p.eventoId);
    if (!ev || p.ubicacion !== "EN_EVENTO" || p.eventoId === evento.id) continue;
    // Si ya terminó y no lo devolvieron, sigue ocupado hasta este momento.
    usar(p, { ...ev, fin: ev.fin > ahora ? ev.fin : ahora });
  }

  return {
    existencias: hay,
    de: (productoId, contenedorId) => {
      const k = clave(productoId, contenedorId);
      return calcular(evento, total.get(k)?.cantidad ?? 0, usos.get(k) ?? []);
    },
  };
}

const nombreDe = async (tx: Tx, id: number) => (await tx.producto.findUnique({ where: { id }, select: { nombre: true } }))?.nombre ?? "Ese producto";

/** Corta si algo no se puede usar en ese horario. Devuelve los avisos que corresponden. */
export async function validar(tx: Tx, vista: Panorama, piezas: readonly Pieza[]): Promise<string[]> {
  const avisos: string[] = [];
  for (const p of piezas) {
    const d = vista.de(p.productoId, p.contenedorId);
    if (p.cantidad > d.maximo) {
      const nombre = await nombreDe(tx, p.productoId);
      const quien = d.superpuestos.map((u) => u.nombre).join(" y ");
      throw new ErrorDeNegocio(
        `${nombre}: ${d.maximo === 0 ? "no está disponible" : `solo hay ${d.maximo}`} en ese horario${quien ? ` (se usa en ${quien})` : ""}.`,
      );
    }
    const aviso = avisoPara({ ...d, otros: [...d.superpuestos, ...d.mismoDia].map((u) => u.nombre) }, p.cantidad);
    if (aviso) avisos.push(`${await nombreDe(tx, p.productoId)}: ${aviso}`);
  }
  return avisos;
}

/** Dos reservas a la vez se hacen de a una: la segunda ya ve la primera. */
export const trabar = (tx: Tx) => tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('stock.Reserva'))`;

/** Deja la reserva de cada pieza en esa cantidad (0 la quita). */
export async function fijar(tx: Tx, quien: Quien, evento: EventoStock, piezas: readonly Pieza[]) {
  if (evento.estado !== "PLANIFICADO") throw new ErrorDeNegocio("La lista ya está confirmada: para llevar algo más, sumalo como una salida nueva.");
  await trabar(tx);
  const avisos = await validar(tx, await panorama(tx, evento), piezas);
  const cambios = [];
  for (const { productoId, contenedorId, cantidad } of piezas) {
    const previa = await tx.reserva.findFirst({ where: { eventoId: evento.id, productoId, contenedorId } });
    if ((previa?.cantidad ?? 0) === cantidad) continue;
    if (cantidad === 0) await tx.reserva.delete({ where: { id: previa!.id } });
    else if (previa) await tx.reserva.update({ where: { id: previa.id }, data: { cantidad } });
    else await tx.reserva.create({ data: { eventoId: evento.id, productoId, contenedorId, cantidad, usuarioId: quien.id } });
    cambios.push({ producto: await nombreDe(tx, productoId), antes: previa?.cantidad ?? 0, despues: cantidad });
  }
  if (cambios.length > 0) {
    // Los avisos quedan guardados: nadie puede decir después que no sabía.
    await registrar(tx, quien, { accion: "stock.reserva.cambiar", entidad: "evento", entidadId: evento.id, detalle: { evento: evento.nombre, cambios, avisos } });
  }
}

/** Al cambiar el horario, todo lo reservado tiene que seguir entrando. */
export async function revalidar(tx: Tx, evento: EventoStock) {
  await trabar(tx);
  const reservas = await tx.reserva.findMany({ where: { eventoId: evento.id } });
  await validar(tx, await panorama(tx, evento), reservas);
}
