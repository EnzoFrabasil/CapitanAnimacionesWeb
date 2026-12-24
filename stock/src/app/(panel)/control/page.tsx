import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { ConMotivo } from "@/componentes/FormAccion";
import { Vacio } from "@/componentes/piezas";
import { deposito } from "@/consultas/catalogo";
import { quienes } from "@/consultas/evento";
import { stock } from "@/lib/base";
import { fechaYHora } from "@/lib/fechas";
import { exigirAdministrador } from "@/modulos/identidad";
import { resolverReclamo } from "./acciones";

export const metadata: Metadata = { title: "Control" };

const duracion = (ms: number) => {
  const minutos = Math.max(0, Math.round(ms / 60_000));
  const horas = Math.floor(minutos / 60);
  if (horas >= 48) return `${Math.floor(horas / 24)} días`;
  return horas > 0 ? `${horas} h ${minutos % 60} min` : `${minutos} min`;
};

const Seccion = ({ titulo, cantidad, children }: { titulo: string; cantidad: number; children: ReactNode }) =>
  cantidad > 0 && (
    <section>
      <h2 className="mb-2 text-xl">{titulo} ({cantidad})</h2>
      <ul className="space-y-3">{children}</ul>
    </section>
  );

const desdeHace30Dias = () => new Date(Date.now() - 30 * 86_400_000);

export default async function Control() {
  const yo = await exigirAdministrador();
  const [reclamos, noCoinciden, tarde, sinVerificar, conPendientes, productos, historial] = await Promise.all([
    stock.reclamo.findMany({
      where: { estado: "PENDIENTE" },
      include: { movimiento: { include: { producto: true, contenedor: true, operacion: { include: { evento: true, verificaciones: true } } } } },
      orderBy: { id: "asc" },
    }),
    stock.verificacion.findMany({ where: { coincide: false, fecha: { gte: desdeHace30Dias() } }, include: { operacion: { include: { evento: true } } }, orderBy: { id: "desc" } }),
    stock.operacion.findMany({ where: { declaradaTarde: true, cargadaEn: { gte: desdeHace30Dias() } }, include: { evento: true, movimientos: { include: { producto: true } } }, orderBy: { id: "desc" } }),
    stock.operacion.findMany({ where: { tipo: "SALIDA", verificaciones: { none: {} }, cargadaEn: { gte: desdeHace30Dias() } }, include: { evento: true }, orderBy: { id: "desc" } }),
    stock.eventoStock.findMany({ where: { estado: "CON_PENDIENTES" }, orderBy: { inicio: "asc" } }),
    deposito(),
    stock.reclamo.groupBy({ by: ["usuarioId"], _count: true, orderBy: { _count: { usuarioId: "desc" } } }),
  ]);
  const nombre = await quienes([
    ...reclamos.flatMap((r) => [r.usuarioId, r.movimiento.operacion.usuarioId, ...r.movimiento.operacion.verificaciones.map((v) => v.usuarioId)]),
    ...noCoinciden.flatMap((v) => [v.usuarioId, v.operacion.usuarioId]),
    ...tarde.map((o) => o.usuarioId),
    ...sinVerificar.map((o) => o.usuarioId),
    ...historial.map((h) => h.usuarioId),
  ]);
  const negativos = productos.filter((p) => p.disponible < 0);
  const fueraDeUso = productos.filter((p) => p.roto > 0 || p.porLimpiar > 0);
  const nada = [reclamos, noCoinciden, tarde, sinVerificar, conPendientes, negativos, fueraDeUso].every((l) => l.length === 0);
  const Evento = ({ e }: { e: { id: number; nombre: string } | null }) => e && <Link href={`/eventos/${e.id}`} className="font-medium text-marino underline">{e.nombre}</Link>;

  return (
    <div className="space-y-8">
      <h1 className="text-3xl">Control</h1>
      {nada && <Vacio>No hay nada para revisar.</Vacio>}

      <Seccion titulo="Reclamos para decidir" cantidad={reclamos.length}>
        {reclamos.map((r) => {
          const salida = r.movimiento.operacion;
          return (
            <li key={r.id} className="tarjeta border-rojo/30">
              <p className="text-lg font-semibold text-marino">{r.cantidad} {r.movimiento.producto.nombre}{r.movimiento.contenedor && ` (${r.movimiento.contenedor.nombre})`}</p>
              <p className="mt-1 text-sm">En <Evento e={salida.evento} />. Salida confirmada por {nombre(salida.usuarioId)} el {fechaYHora(salida.cargadaEn)}.{" "}
                {salida.verificaciones.length ? salida.verificaciones.map((v) => `${nombre(v.usuarioId)} ${v.coincide ? "verificó que coincidía" : "dijo que no coincidía"}.`).join(" ") : "Nadie la verificó."}</p>
              <p className="mt-2">{nombre(r.usuarioId)} dice que no lo llevaron: “{r.motivo}”</p>
              <p className="text-sm font-medium text-[#7a4300]">Lo informó {duracion(r.fecha.getTime() - salida.cargadaEn.getTime())} después de salir.</p>
              {r.usuarioId === yo.id ? (
                <p className="mt-3 text-sm">El reclamo es tuyo: lo tiene que decidir otro administrador.</p>
              ) : (
                <div className="mt-3 flex flex-wrap gap-2">
                  <ConMotivo accion={resolverReclamo.bind(null, r.id, true)} abrir="Aceptar" boton="Aceptar: está en el depósito" etiqueta="¿En qué te basaste?" />
                  <ConMotivo accion={resolverReclamo.bind(null, r.id, false)} abrir="Rechazar" boton="Rechazar: es una pérdida" etiqueta="¿En qué te basaste?" clase="boton-peligro" />
                </div>
              )}
            </li>
          );
        })}
      </Seccion>

      <Seccion titulo="Verificaciones que no coinciden" cantidad={noCoinciden.length}>
        {noCoinciden.map((v) => <li key={v.id} className="tarjeta"><Evento e={v.operacion.evento} />: {nombre(v.usuarioId)} revisó lo que cargó {nombre(v.operacion.usuarioId)} y dice “{v.nota}”. <span className="text-sm">{fechaYHora(v.fecha)}</span></li>)}
      </Seccion>
      <Seccion titulo="Las cuentas no dan" cantidad={negativos.length}>
        {negativos.map((p) => <li key={p.id} className="tarjeta"><Link href={`/productos/${p.id}`} className="font-medium text-marino underline">{p.nombre}</Link>: figura {p.disponible} en el depósito. Se llevaron más de lo que había anotado.</li>)}
      </Seccion>
      <Seccion titulo="Eventos con pendientes" cantidad={conPendientes.length}>
        {conPendientes.map((e) => <li key={e.id} className="tarjeta"><Evento e={e} /></li>)}
      </Seccion>
      <Seccion titulo="Declarado tarde, últimos 30 días" cantidad={tarde.length}>
        {tarde.map((o) => <li key={o.id} className="tarjeta"><Evento e={o.evento} />: {nombre(o.usuarioId)} cargó {o.movimientos.map((m) => `${m.cantidad} ${m.producto.nombre}`).join(", ")} el {fechaYHora(o.cargadaEn)}. “{o.motivo}”</li>)}
      </Seccion>
      <Seccion titulo="Salidas sin verificar, últimos 30 días" cantidad={sinVerificar.length}>
        {sinVerificar.map((o) => <li key={o.id} className="tarjeta"><Evento e={o.evento} />: la cargó {nombre(o.usuarioId)} el {fechaYHora(o.cargadaEn)}.</li>)}
      </Seccion>
      <Seccion titulo="Roto, mojado o sucio" cantidad={fueraDeUso.length}>
        {fueraDeUso.map((p) => <li key={p.id} className="tarjeta"><Link href={`/productos/${p.id}`} className="font-medium text-marino underline">{p.nombre}</Link>: {[p.roto && `${p.roto} fuera de uso`, p.porLimpiar && `${p.porLimpiar} por limpiar`].filter(Boolean).join(", ")}</li>)}
      </Seccion>
      <Seccion titulo="Quiénes hicieron reclamos" cantidad={historial.length}>
        {historial.map((h) => <li key={h.usuarioId} className="tarjeta">{nombre(h.usuarioId)}: {h._count}</li>)}
      </Seccion>
    </div>
  );
}
