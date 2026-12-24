import type { Metadata } from "next";
import Link from "next/link";
import { Estado, Vacio } from "@/componentes/piezas";
import type { EventoStock } from "@/generated/prisma/client";
import { stock } from "@/lib/base";
import { rango } from "@/lib/fechas";
import { exigirUsuario } from "@/modulos/identidad";

export const metadata: Metadata = { title: "Eventos" };

const Lista = ({ titulo, eventos }: { titulo: string; eventos: EventoStock[] }) =>
  eventos.length > 0 && (
    <section className="mt-6">
      <h2 className="mb-2 text-lg">{titulo}</h2>
      <ul className="grid gap-3 sm:grid-cols-2">
        {eventos.map((e) => (
          <li key={e.id}>
            <Link href={`/eventos/${e.id}`} className="tarjeta block h-full hover:border-marino/40">
              <span className="flex items-start justify-between gap-3">
                <span className="font-semibold text-marino">{e.nombre}</span>
                <Estado estado={e.estado} />
              </span>
              <span className="mt-1 block text-sm">{rango(e.inicio, e.fin)}</span>
              {e.direccion && <span className="block truncate text-sm">{e.direccion}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );

export default async function Eventos() {
  await exigirUsuario();
  const [abiertos, terminados] = await Promise.all([
    stock.eventoStock.findMany({ where: { estado: { in: ["PLANIFICADO", "EN_CURSO", "CON_PENDIENTES"] } }, orderBy: { inicio: "asc" } }),
    stock.eventoStock.findMany({ where: { estado: { in: ["CERRADO", "CANCELADO"] } }, orderBy: { inicio: "desc" }, take: 30 }),
  ]);
  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-3xl">Eventos</h1>
        <Link href="/eventos/nuevo" className="boton-principal">Nuevo evento</Link>
      </div>
      {abiertos.length === 0 && <div className="mt-6"><Vacio>No hay eventos abiertos. Creá uno para anotar lo que se llevan.</Vacio></div>}
      <Lista titulo="Afuera ahora" eventos={abiertos.filter((e) => e.estado === "EN_CURSO")} />
      <Lista titulo="Con pendientes" eventos={abiertos.filter((e) => e.estado === "CON_PENDIENTES")} />
      <Lista titulo="Próximos" eventos={abiertos.filter((e) => e.estado === "PLANIFICADO")} />
      <Lista titulo="Terminados" eventos={terminados} />
    </>
  );
}
