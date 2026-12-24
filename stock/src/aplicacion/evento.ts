import { stock, type Tx } from "@/lib/base";
import { ErrorDeNegocio } from "@/lib/errores";
import { registrar } from "@/modulos/auditoria";
import { armar, clave, sumar, type Pieza } from "@/modulos/catalogo/composite";
import * as eventos from "@/modulos/eventos";
import type { UsuarioStock } from "@/modulos/identidad";
import * as movimientos from "@/modulos/movimientos";
import * as reservas from "@/modulos/reservas";

// Lo que se hace con un evento de punta a punta. Acá se coordinan los módulos,
// que no se conocen más de lo necesario. Cada función es todo o nada.

const enTransaccion = <T>(hacer: (tx: Tx) => Promise<T>) => stock.$transaction(hacer, { timeout: 20_000, maxWait: 10_000 });

const nombres = async (tx: Tx, piezas: readonly Pieza[]) => {
  const filas = await tx.producto.findMany({ where: { id: { in: piezas.map((p) => p.productoId) } }, select: { id: true, nombre: true } });
  const porId = new Map(filas.map((f) => [f.id, f.nombre]));
  return (p: Pieza) => porId.get(p.productoId) ?? `Producto ${p.productoId}`;
};

export const crearEvento = (quien: UsuarioStock, datos: eventos.DatosEvento) => enTransaccion((tx) => eventos.crear(tx, quien, datos));

export const editarEvento = (quien: UsuarioStock, id: number, datos: eventos.DatosEvento) =>
  enTransaccion(async (tx) => {
    const { evento, cambioHorario } = await eventos.editar(tx, quien, await eventos.tomar(tx, id), datos);
    if (cambioHorario && evento.estado === "PLANIFICADO") await reservas.revalidar(tx, evento);
  });

export const cancelarEvento = (quien: UsuarioStock, id: number, motivo: string) =>
  enTransaccion(async (tx) => eventos.pasarA(tx, quien, await eventos.tomar(tx, id), "cancelar", motivo));

export const reservar = (quien: UsuarioStock, id: number, piezas: Pieza[]) =>
  enTransaccion(async (tx) => reservas.fijar(tx, quien, await eventos.tomar(tx, id), sumar(piezas)));

/**
 * Confirma que salió: la primera vez congela la lista, después suma otra salida.
 * `tarde`: ya se lo habían llevado y se olvidaron de anotarlo.
 */
export const confirmarSalida = (quien: UsuarioStock, id: number, elegidas: Pieza[], tarde?: { motivo: string }) =>
  enTransaccion(async (tx) => {
    const evento = await eventos.tomar(tx, id);
    const primera = evento.estado === "PLANIFICADO";
    if (primera && tarde) throw new ErrorDeNegocio("Primero confirmá la salida del evento.");
    const pedidas = sumar(elegidas).filter((p) => p.cantidad > 0);
    if (pedidas.length === 0) throw new ErrorDeNegocio("No elegiste nada para llevar.");
    await eventos.pasarA(tx, quien, evento, primera ? "confirmarSalida" : "sumarSalida");

    await reservas.trabar(tx);
    const vista = await reservas.panorama(tx, evento);
    const nombre = await nombres(tx, pedidas);
    const quedan = new Map(vista.existencias.filter((e) => e.ubicacion === "DISPONIBLE").map((e) => [clave(e.productoId, e.contenedorId), { ...e }]));
    const avisos = tarde ? [] : await reservas.validar(tx, vista, pedidas);
    const salen: Pieza[] = [];
    // Primero lo suelto y después las cajas: si se llevan aparte algo de una caja, la caja sale sin eso.
    const conPiezas = pedidas.map((p) => ({ p, esCaja: armar(p.productoId, p.contenedorId, vista.existencias).piezas(1).length > 1 }));
    for (const { p } of conPiezas.sort((a, b) => Number(a.esCaja) - Number(b.esCaja))) {
      const hay = quedan.get(clave(p.productoId, p.contenedorId))?.cantidad ?? 0;
      if (!tarde && hay < p.cantidad) {
        throw new ErrorDeNegocio(
          `${nombre(p)}: ${hay <= 0 ? "no está en el depósito ahora" : `en el depósito hay ${hay}`}. Si ya lo tenés, falta registrar la vuelta del evento donde se usó.`,
        );
      }
      for (const pieza of armar(p.productoId, p.contenedorId, [...quedan.values()]).piezas(p.cantidad)) {
        salen.push(pieza);
        const resto = quedan.get(clave(pieza.productoId, pieza.contenedorId));
        if (resto) resto.cantidad -= pieza.cantidad;
      }
    }

    const ocurrio = tarde ? await tx.operacion.findFirst({ where: { eventoId: id, tipo: "SALIDA" }, orderBy: { id: "asc" } }) : null;
    const operacion = await movimientos.guardar(tx, quien, {
      tipo: "SALIDA",
      eventoId: id,
      declaradaTarde: Boolean(tarde),
      motivo: tarde?.motivo,
      ...(ocurrio ? { ocurrioEn: ocurrio.ocurrioEn } : {}),
      movimientos: sumar(salen).map((p) => ({ ...p, desde: "DISPONIBLE", hacia: "EN_EVENTO" })),
    });

    const reservado = primera ? await tx.reserva.findMany({ where: { eventoId: id }, include: { producto: { select: { nombre: true } } } }) : [];
    const llevado = new Map(pedidas.map((p) => [clave(p.productoId, p.contenedorId), p.cantidad]));
    await registrar(tx, quien, {
      accion: tarde ? "stock.salida.tarde" : "stock.salida.confirmar",
      entidad: "evento",
      entidadId: id,
      detalle: {
        evento: evento.nombre,
        operacion: operacion.id,
        lleva: pedidas.map((p) => ({ producto: nombre(p), cantidad: p.cantidad })),
        noLlevoLoReservado: reservado
          .map((r) => ({ producto: r.producto.nombre, reservado: r.cantidad, lleva: llevado.get(clave(r.productoId, r.contenedorId)) ?? 0 }))
          .filter((r) => r.lleva < r.reservado),
        avisos,
        ...(tarde ? { motivo: tarde.motivo } : {}),
      },
    });
  });

export interface LineaVuelta extends Pieza {
  /** Resultado elegido, o "reclamo" si dicen que eso no lo llevaron. */
  resultado: number | "reclamo";
  nota: string | null;
}

/** Registra qué pasó con lo que se llevaron, y decide si el evento queda cerrado o con pendientes. */
export const registrarVuelta = (quien: UsuarioStock, id: number, lineas: LineaVuelta[]) =>
  enTransaccion(async (tx) => {
    const evento = await eventos.tomar(tx, id);
    if (evento.estado !== "EN_CURSO" && evento.estado !== "CON_PENDIENTES") throw new ErrorDeNegocio("Este evento no tiene nada afuera.");
    if (lineas.length === 0) throw new ErrorDeNegocio("No marcaste nada.");

    const resultados = new Map((await tx.resultado.findMany()).map((r) => [r.id, r]));
    const productos = new Map((await tx.producto.findMany({ where: { id: { in: lineas.map((l) => l.productoId) } } })).map((p) => [p.id, p]));
    const nuevos: movimientos.NuevoMovimiento[] = [];
    const reclamos: LineaVuelta[] = [];
    let quedaPendiente = false;
    for (const l of lineas) {
      const nombre = productos.get(l.productoId)?.nombre ?? "Un producto";
      const pieza = { productoId: l.productoId, contenedorId: l.contenedorId, cantidad: l.cantidad };
      if (l.resultado === "reclamo") {
        if (!l.nota) throw new ErrorDeNegocio(`${nombre}: contá por qué decís que no lo llevaron.`);
        reclamos.push(l);
        nuevos.push({ ...pieza, desde: "EN_EVENTO", hacia: "FALTANTE", nota: l.nota });
        continue;
      }
      const r = resultados.get(l.resultado);
      if (!r?.activo) throw new ErrorDeNegocio("Ese resultado ya no existe. Actualizá la página.");
      if (r.exigeNota && !l.nota) throw new ErrorDeNegocio(`${nombre}: "${r.nombre}" necesita una explicación.`);
      if (r.soloConsumibles && !productos.get(l.productoId)?.consumible) throw new ErrorDeNegocio(`${nombre} no es algo que se gaste.`);
      if (!r.cierraPendiente) quedaPendiente = true;
      nuevos.push({ ...pieza, desde: "EN_EVENTO", hacia: r.destino, resultadoId: r.id, nota: l.nota });
    }
    const operacion = await movimientos.guardar(tx, quien, { tipo: "DEVOLUCION", eventoId: id, movimientos: nuevos });

    for (const l of reclamos) {
      const salida = await movimientos.ultimaSalida(tx, id, l.productoId, l.contenedorId);
      if (!salida) throw new ErrorDeNegocio("Eso no figura en la salida de este evento.");
      await tx.reclamo.create({ data: { movimientoId: salida.id, usuarioId: quien.id, cantidad: l.cantidad, motivo: l.nota! } });
    }

    await registrar(tx, quien, {
      accion: "stock.vuelta.registrar",
      entidad: "evento",
      entidadId: id,
      detalle: {
        evento: evento.nombre,
        operacion: operacion.id,
        vuelve: lineas.map((l) => ({
          producto: productos.get(l.productoId)?.nombre,
          cantidad: l.cantidad,
          resultado: l.resultado === "reclamo" ? "Dice que no lo llevaron" : resultados.get(l.resultado)?.nombre,
          ...(l.nota ? { nota: l.nota } : {}),
        })),
      },
    });

    const pendientes = await movimientos.pendientesDe(tx, id);
    const declarados = await movimientos.declaradosAfuera(tx, id);
    const sinDeclarar = pendientes.some((p) => p.ubicacion === "EN_EVENTO" && !declarados.has(clave(p.productoId, p.contenedorId)));
    // Si alguna vez quedó con pendientes, lo cierra un administrador.
    if (evento.estado === "CON_PENDIENTES" || (!sinDeclarar && (pendientes.length > 0 || quedaPendiente))) {
      return (await eventos.pasarA(tx, quien, evento, "dejarPendientes")).estado;
    }
    return (await eventos.pasarA(tx, quien, evento, sinDeclarar ? "seguir" : "cerrar")).estado;
  });

/** Un faltante apareció (cualquiera) o se da por perdido (administrador). */
export const resolverFaltante = (quien: UsuarioStock, id: number, pieza: Pieza, destino: "DISPONIBLE" | "BAJA", nota: string) =>
  enTransaccion(async (tx) => {
    const evento = await eventos.tomar(tx, id);
    const reclamo = await tx.reclamo.findFirst({
      where: { estado: "PENDIENTE", movimiento: { productoId: pieza.productoId, contenedorId: pieza.contenedorId, operacion: { eventoId: id } } },
    });
    if (reclamo) throw new ErrorDeNegocio("Hay un reclamo sobre eso: primero lo tiene que resolver un administrador.");
    await movimientos.guardar(tx, quien, { tipo: "RESOLUCION", eventoId: id, motivo: nota, movimientos: [{ ...pieza, desde: "FALTANTE", hacia: destino, nota }] });
    const nombre = await nombres(tx, [pieza]);
    await registrar(tx, quien, {
      accion: destino === "BAJA" ? "stock.faltante.perdido" : "stock.faltante.aparecio",
      entidad: "evento",
      entidadId: id,
      detalle: { evento: evento.nombre, producto: nombre(pieza), cantidad: pieza.cantidad, nota },
    });
  });

export const cerrarEvento = (quien: UsuarioStock, id: number, nota: string) =>
  enTransaccion(async (tx) => {
    const evento = await eventos.tomar(tx, id);
    if (evento.estado !== "CON_PENDIENTES") throw new ErrorDeNegocio("Este evento no se puede cerrar ahora.");
    if ((await movimientos.pendientesDe(tx, id)).length > 0) throw new ErrorDeNegocio("Todavía hay cosas sin resolver en este evento.");
    await eventos.pasarA(tx, quien, evento, "cerrar", nota);
  });

export const reabrirEvento = (quien: UsuarioStock, id: number, motivo: string) =>
  enTransaccion(async (tx) => eventos.pasarA(tx, quien, await eventos.tomar(tx, id), "reabrir", motivo));
