import type { Metadata } from "next";
import Link from "next/link";
import { ConMotivo, FormAccion } from "@/componentes/FormAccion";
import { Aviso, Estado, Foto, Vacio } from "@/componentes/piezas";
import { elegiblesPara } from "@/consultas/catalogo";
import { eventoONada, operacionesDe, pendientesConNombre, quienes } from "@/consultas/evento";
import { stock } from "@/lib/base";
import { fechaYHora, rango } from "@/lib/fechas";
import { clave } from "@/modulos/catalogo/composite";
import { exigirEventos, puede } from "@/modulos/identidad";
import { avisoPara } from "@/modulos/reservas/disponibilidad";
import { aparecio, cancelarEvento, cerrarEvento, darPorPerdido, reabrirEvento, verificarOperacion } from "../acciones";

export const metadata: Metadata = { title: "Evento" };

const TITULO = { SALIDA: "Salida", DEVOLUCION: "Vuelta", CORRECCION: "Reclamo aceptado", RESOLUCION: "Resolución", ALTA: "Alta", AJUSTE: "Ajuste" } as const;

export default async function PaginaEvento({ params }: PageProps<"/eventos/[id]">) {
  const yo = await exigirEventos();
  const evento = await eventoONada((await params).id);
  const esAdmin = puede(yo, "ADMINISTRAR");
  const [operaciones, pendientes, reclamos] = await Promise.all([
    operacionesDe(evento.id),
    pendientesConNombre(evento.id),
    stock.reclamo.findMany({ where: { estado: "PENDIENTE", movimiento: { operacion: { eventoId: evento.id } } }, include: { movimiento: true } }),
  ]);
  const nombre = await quienes([evento.creadoPorId, ...operaciones.flatMap((o) => [o.usuarioId, ...o.verificaciones.map((v) => v.usuarioId)])]);
  const afuera = pendientes.filter((p) => p.ubicacion === "EN_EVENTO");
  const faltantes = pendientes.filter((p) => p.ubicacion === "FALTANTE");
  const reclamado = new Set(reclamos.map((r) => clave(r.movimiento.productoId, r.movimiento.contenedorId)));

  return (
    <div className="space-y-6">
      <div>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl">{evento.nombre}</h1>
          <Estado estado={evento.estado} />
        </div>
        <p className="mt-1">{rango(evento.inicio, evento.fin)}</p>
        {(evento.cliente || evento.direccion) && <p>{[evento.cliente, evento.direccion].filter(Boolean).join(", ")}</p>}
        <p className="text-sm">Lo creó {nombre(evento.creadoPorId)}</p>
      </div>

      {evento.estado === "PLANIFICADO" && <Planificado id={evento.id} />}

      {(evento.estado === "EN_CURSO" || evento.estado === "CON_PENDIENTES") && (
        <>
          <div className="flex flex-wrap gap-3">
            {afuera.length > 0 && <Link href={`/eventos/${evento.id}/vuelta`} className="boton-principal">Registrar vuelta</Link>}
            <Link href={`/eventos/${evento.id}/agregar`} className="boton-secundario">Sumar algo que falta anotar</Link>
          </div>
          {afuera.length > 0 && (
            <section>
              <h2 className="mb-2 text-xl">Está afuera</h2>
              <ul className="tarjeta divide-y divide-marino/10 py-1">
                {afuera.filter((p) => !p.caja || !afuera.some((c) => c.productoId === p.contenedorId)).map((p) => {
                  const adentro = afuera.filter((x) => x.contenedorId === p.productoId);
                  return (
                    <li key={clave(p.productoId, p.contenedorId)} className="py-2.5">
                      <p className="flex justify-between gap-3"><span className="font-medium text-marino">{p.nombre}{p.caja && <span className="font-normal text-texto"> de {p.caja}</span>}</span><span className="tabular-nums">{p.cantidad}</span></p>
                      {adentro.length > 0 && <p className="text-sm">Con {adentro.map((x) => (x.cantidad > 1 ? `${x.cantidad} ${x.nombre}` : x.nombre)).join(", ")}</p>}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </>
      )}

      {faltantes.length > 0 && (
        <section>
          <h2 className="mb-2 text-xl">No aparece</h2>
          <ul className="space-y-3">
            {faltantes.map((p) => {
              const pieza = { productoId: p.productoId, contenedorId: p.contenedorId, cantidad: p.cantidad };
              const k = clave(p.productoId, p.contenedorId);
              return (
                <li key={k} className="tarjeta border-rojo/30">
                  <p className="font-medium text-marino">{p.cantidad} {p.nombre}{p.caja && ` (${p.caja})`}</p>
                  {reclamado.has(k) ? (
                    <p className="mt-1 text-sm">Hay un reclamo: dicen que no lo llevaron. {esAdmin ? <Link href="/control" className="font-medium text-marino underline">Resolverlo</Link> : "Lo decide un administrador."}</p>
                  ) : (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <ConMotivo accion={aparecio.bind(null, evento.id, pieza)} abrir="Apareció" boton="Confirmar que apareció" etiqueta="¿Dónde estaba?" />
                      {esAdmin && <ConMotivo accion={darPorPerdido.bind(null, evento.id, pieza)} abrir="Dar por perdido" boton="Dar de baja" etiqueta="¿Qué se decidió?" clase="boton-peligro" />}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {evento.estado === "CON_PENDIENTES" && pendientes.length === 0 && (
        <section className="tarjeta">
          <p className="mb-3">No queda nada pendiente. {esAdmin ? "Revisá el historial y cerrá el evento." : "Falta que un administrador lo revise y lo cierre."}</p>
          {esAdmin && <ConMotivo accion={cerrarEvento.bind(null, evento.id)} abrir="Cerrar evento" boton="Cerrar evento" etiqueta="¿Cómo se resolvió?" clase="boton-principal" />}
        </section>
      )}
      {evento.estado === "CERRADO" && esAdmin && <ConMotivo accion={reabrirEvento.bind(null, evento.id)} abrir="Reabrir evento" boton="Reabrir" etiqueta="¿Por qué se reabre?" />}

      {operaciones.length > 0 && (
        <section>
          <h2 className="mb-2 text-xl">Historial</h2>
          <ol className="space-y-3">
            {operaciones.map((o) => {
              const verificable = o.tipo === "SALIDA" || o.tipo === "DEVOLUCION";
              const yaVerifique = o.verificaciones.some((v) => v.usuarioId === yo.id);
              return (
                <li key={o.id} className="tarjeta">
                  <p className="font-semibold text-marino">{TITULO[o.tipo]}{o.declaradaTarde && ", declarada tarde"}</p>
                  <p className="text-sm">{nombre(o.usuarioId)}, {fechaYHora(o.cargadaEn)}</p>
                  {o.motivo && <p className="mt-1 text-sm">“{o.motivo}”</p>}
                  <ul className="mt-2 space-y-1 text-sm">
                    {o.movimientos.map((m) => (
                      <li key={m.id}>
                        {m.cantidad} {m.producto.nombre}
                        {m.contenedor && ` (${m.contenedor.nombre})`}
                        {o.tipo === "DEVOLUCION" && <strong className="font-medium text-marino">: {m.resultado?.nombre ?? "Dicen que no lo llevaron"}</strong>}
                        {m.nota && m.nota !== o.motivo && `. ${m.nota}`}
                      </li>
                    ))}
                  </ul>
                  {verificable && (
                    <div className="mt-3 border-t border-marino/10 pt-3 text-sm">
                      {o.verificaciones.length === 0 && <p className="mb-2 font-medium text-[#7a4300]">Sin verificar por otra persona</p>}
                      {o.verificaciones.map((v) => (
                        <p key={v.id} className={v.coincide ? "text-[#0a6b58]" : "font-medium text-rojo"}>
                          {nombre(v.usuarioId)} {v.coincide ? "verificó que coincide" : `dice que no coincide: ${v.nota}`}, {fechaYHora(v.fecha)}
                        </p>
                      ))}
                      {o.usuarioId !== yo.id && !yaVerifique && (
                        <div className="flex flex-wrap items-start gap-2">
                          <FormAccion accion={verificarOperacion.bind(null, o.id, true)} boton="Lo controlé y coincide" clase="boton-secundario" />
                          <ConMotivo accion={verificarOperacion.bind(null, o.id, false)} abrir="No coincide" boton="Avisar que no coincide" etiqueta="¿Qué es distinto?" clase="boton-peligro" />
                        </div>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      )}
    </div>
  );
}

async function Planificado({ id }: { id: number }) {
  const evento = await stock.eventoStock.findUniqueOrThrow({ where: { id } });
  const [reservas, elegibles] = await Promise.all([
    stock.reserva.findMany({ where: { eventoId: id }, include: { producto: true, contenedor: true }, orderBy: { producto: { nombre: "asc" } } }),
    elegiblesPara(evento),
  ]);
  const porClave = new Map(elegibles.flatMap((e) => [e, ...e.piezas]).map((e) => [e.clave, e]));
  return (
    <>
      <div className="flex flex-wrap gap-3">
        {reservas.length > 0 && <Link href={`/eventos/${id}/salida`} className="boton-principal">Preparar salida</Link>}
        <Link href={`/eventos/${id}/agregar`} className={reservas.length ? "boton-secundario" : "boton-principal"}>{reservas.length ? "Cambiar la lista" : "Elegir qué llevar"}</Link>
        <Link href={`/eventos/${id}/editar`} className="boton-secundario">Editar datos</Link>
        <ConMotivo accion={cancelarEvento.bind(null, id)} abrir="Cancelar evento" boton="Cancelar evento" etiqueta="¿Por qué se cancela?" clase="boton-peligro" />
      </div>
      <section>
        <h2 className="mb-2 text-xl">Reservado</h2>
        {reservas.length === 0 ? (
          <Vacio>Todavía no eligieron nada para este evento.</Vacio>
        ) : (
          <ul className="grid items-start gap-3 md:grid-cols-2">
            {reservas.map((r) => {
              const e = porClave.get(clave(r.productoId, r.contenedorId));
              const aviso = e && avisoPara(e, r.cantidad);
              return (
                <li key={r.id} className="tarjeta">
                  <div className="flex items-center gap-3">
                    <Foto id={r.producto.fotoId} nombre={r.producto.nombre} />
                    <p className="flex-1 leading-snug font-medium text-marino">{r.producto.nombre}{r.contenedor && <span className="block text-sm font-normal text-texto">De {r.contenedor.nombre}</span>}</p>
                    <span className="text-lg font-semibold text-marino tabular-nums">{r.cantidad}</span>
                  </div>
                  {e && r.cantidad > e.maximo && <div className="mt-2"><Aviso tono="error">{e.motivo ?? `Quedan ${e.maximo}`}. Cambiá la lista antes de salir.</Aviso></div>}
                  {aviso && <div className="mt-2"><Aviso>{aviso}</Aviso></div>}
                  {e && e.falta.length > 0 && <div className="mt-2"><Aviso>Incompleto: falta {e.falta.join(", ")}.</Aviso></div>}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
