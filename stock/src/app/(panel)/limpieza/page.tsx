import type { Metadata } from "next";
import { ConMotivo, FormAccion } from "@/componentes/FormAccion";
import { Aviso, Foto, Vacio } from "@/componentes/piezas";
import { quienes } from "@/consultas/evento";
import { porLimpiar, ultimasLimpiezas } from "@/consultas/limpieza";
import { dia, fechaYHora, hora } from "@/lib/fechas";
import { exigirLimpieza } from "@/modulos/identidad";
import { estaRoto, yaEstaLimpio } from "./acciones";

export const metadata: Metadata = { title: "Limpieza" };

const Cuantos = ({ cantidad }: { cantidad: number }) =>
  cantidad === 1 ? (
    <input type="hidden" name="cantidad" value={1} />
  ) : (
    <label className="block">
      <span className="etiqueta">¿Cuántos de los {cantidad}?</span>
      <input name="cantidad" type="number" inputMode="numeric" min={1} max={cantidad} defaultValue={cantidad} required className="campo max-w-28" />
    </label>
  );

export default async function Limpieza() {
  await exigirLimpieza();
  const [cosas, ultimas] = await Promise.all([porLimpiar(), ultimasLimpiezas()]);
  const nombre = await quienes([...cosas.map((c) => c.trajo), ...ultimas.map((u) => u.operacion.usuarioId)]);
  return (
    <>
      <h1 className="text-3xl">Limpieza</h1>
      <p className="mt-1 mb-5">Lo que volvió mojado o sucio. No se puede llevar a un evento hasta que esté marcado como limpio.</p>
      {cosas.length === 0 && <Vacio>No hay nada para limpiar.</Vacio>}
      <ul className="grid items-start gap-3 md:grid-cols-2">
        {cosas.map((c) => (
          <li key={`${c.clave}-${c.cantidad}`} className="tarjeta space-y-3">
            <div className="flex gap-3">
              <Foto id={c.fotoId} nombre={c.nombre} />
              <div>
                <p className="leading-snug font-semibold text-marino">{c.cantidad > 1 && `${c.cantidad} `}{c.nombre}</p>
                {c.caja && <p className="text-sm">De {c.caja}</p>}
                {c.desde && <p className="text-sm">{c.evento && `Volvió de ${c.evento.nombre}. `}Lo anotó {nombre(c.trajo)}, {fechaYHora(c.desde)}</p>}
                {c.nota && <p className="text-sm">“{c.nota}”</p>}
              </div>
            </div>
            {c.loNecesita && <Aviso>Hace falta para {c.loNecesita.nombre}, {dia(c.loNecesita.inicio)} a las {hora(c.loNecesita.inicio)}.</Aviso>}
            <FormAccion accion={yaEstaLimpio.bind(null, c.productoId, c.contenedorId)} boton="Ya está limpio y seco" clase="boton-principal w-full"><Cuantos cantidad={c.cantidad} /></FormAccion>
            <ConMotivo accion={estaRoto.bind(null, c.productoId, c.contenedorId)} abrir="Encontré algo roto" boton="Avisar que está roto" etiqueta="¿Qué tiene?" clase="boton-peligro"><Cuantos cantidad={c.cantidad} /></ConMotivo>
          </li>
        ))}
      </ul>
      {ultimas.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-2 text-xl">Quién limpió qué</h2>
          <ul className="tarjeta divide-y divide-marino/10 py-1">
            {ultimas.map((u) => (
              <li key={u.id} className="py-2.5 text-sm">
                <strong className="font-medium text-marino">{nombre(u.operacion.usuarioId)}</strong> {u.hacia === "DISPONIBLE" ? "limpió" : "encontró roto"} {u.cantidad} {u.producto.nombre}, {fechaYHora(u.operacion.cargadaEn)}
                {u.nota && `. “${u.nota}”`}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
