import type { ReactNode } from "react";
import type { EstadoEvento } from "@/generated/prisma/enums";
import { NOMBRE_ESTADO } from "@/modulos/eventos/estados";

const COLOR: Record<EstadoEvento, string> = {
  PLANIFICADO: "bg-azul/15 text-[#0b5a86]",
  EN_CURSO: "bg-amarillo/30 text-[#7a4300]",
  CON_PENDIENTES: "bg-rojo/12 text-[#a82414]",
  CERRADO: "bg-verde/15 text-[#0a6b58]",
  CANCELADO: "bg-marino/10 text-marino",
};

export const Estado = ({ estado }: { estado: EstadoEvento }) => (
  <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${COLOR[estado]}`}>{NOMBRE_ESTADO[estado]}</span>
);

export function Foto({ id, nombre, clase = "size-14" }: { id: string | null; nombre: string; clase?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- pide sesión: no puede pasar por el optimizador
  if (id) return <img src={`/imagenes/${id}`} alt="" loading="lazy" className={`${clase} shrink-0 rounded-xl bg-crema object-cover`} />;
  return (
    <span aria-hidden className={`${clase} flex shrink-0 items-center justify-center rounded-xl bg-crema font-titulo text-xl font-semibold text-marino/45`}>
      {nombre.replace(/^(Inflable|Motor|Tupper|Caja de|Alargue) /, "").charAt(0).toUpperCase()}
    </span>
  );
}

export const Aviso = ({ children, tono = "cuidado" }: { children: ReactNode; tono?: "cuidado" | "error" }) => (
  <p className={`flex gap-2 rounded-lg px-3 py-2 text-sm ${tono === "error" ? "bg-rojo/10 text-[#a82414]" : "bg-amarillo/25 text-[#6b3b00]"}`}>
    <svg aria-hidden viewBox="0 0 24 24" className="mt-0.5 size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 9a6 6 0 1 1 12 0c0 6 2.5 7 2.5 7h-17S6 15 6 9M10 20a2.2 2.2 0 0 0 4 0" />
    </svg>
    <span>{children}</span>
  </p>
);

export const Vacio = ({ children }: { children: ReactNode }) => <p className="rounded-2xl border border-dashed border-marino/25 p-6 text-center text-marino/75">{children}</p>;
