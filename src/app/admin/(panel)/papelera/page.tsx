import { Suspense } from "react";
import { claseTarjeta } from "@/components/admin/estilos";
import { EncabezadoPagina } from "@/components/admin/Seccion";
import { DIAS_PAPELERA, purgarPapelera } from "@/lib/admin/papelera";
import { exigirPermiso } from "@/lib/auth/usuario";
import { formatearFechaHora } from "@/lib/formato";
import { prisma } from "@/lib/prisma";
import { BotonesPapelera } from "./BotonesPapelera";

export default function PaginaPapelera() {
  return (
    <div className="space-y-5">
      <EncabezadoPagina
        titulo="Papelera"
        ayuda={`Los inscriptos que se eliminan quedan acá ${DIAS_PAPELERA} días. «Restaurar» los devuelve a la lista tal como estaban: datos, contactos, opciones, grupo, estado y número de inscripción.`}
      />
      <Suspense fallback={<p>Cargando papelera…</p>}>
        <Papelera />
      </Suspense>
    </div>
  );
}

const MS_DIA = 24 * 60 * 60 * 1000;

async function Papelera() {
  await exigirPermiso("inscriptos.borrar");
  await purgarPapelera();
  const [items, temporadas] = await Promise.all([
    prisma.papeleraInscripto.findMany({
      orderBy: { eliminadoEn: "desc" },
      select: { id: true, eliminadoEn: true, eliminadoPor: true, temporadaId: true, nombre: true, dni: true, inscripcionNumero: true },
    }),
    prisma.temporada.findMany({ select: { id: true, nombre: true } }),
  ]);
  const nombreTemporada = new Map(temporadas.map((t) => [t.id, t.nombre]));

  if (items.length === 0) {
    return <p className={`${claseTarjeta} text-sm`}>La Papelera está vacía.</p>;
  }

  const ahora = Date.now();
  return (
    <ul className="space-y-3">
      {items.map((it) => {
        const quedan = Math.max(0, DIAS_PAPELERA - Math.floor((ahora - it.eliminadoEn.getTime()) / MS_DIA));
        return (
          <li key={it.id} className={`${claseTarjeta} flex flex-wrap items-center justify-between gap-3`}>
            <div className="min-w-0">
              <p className="font-semibold text-marino">{it.nombre}</p>
              <p className="text-sm text-texto/80">
                DNI {it.dni} · Inscripción N.º {it.inscripcionNumero}
                {nombreTemporada.has(it.temporadaId) && ` · ${nombreTemporada.get(it.temporadaId)}`}
              </p>
              <p className="text-xs text-texto/70">
                Eliminado el {formatearFechaHora(it.eliminadoEn)}
                {it.eliminadoPor && ` por ${it.eliminadoPor}`} · se borra para siempre en {quedan}{" "}
                {quedan === 1 ? "día" : "días"}
              </p>
            </div>
            <BotonesPapelera id={it.id} nombre={it.nombre} />
          </li>
        );
      })}
    </ul>
  );
}
