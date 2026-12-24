import type { EstadoEvento } from "@/generated/prisma/enums";
import { ErrorDeNegocio } from "@/lib/errores";

// Etapas del evento. Lo que no figura en la etapa actual, se rechaza.
export const TRANSICIONES = {
  PLANIFICADO: { confirmarSalida: "EN_CURSO", cancelar: "CANCELADO" },
  EN_CURSO: { sumarSalida: "EN_CURSO", seguir: "EN_CURSO", dejarPendientes: "CON_PENDIENTES", cerrar: "CERRADO" },
  CON_PENDIENTES: { sumarSalida: "EN_CURSO", dejarPendientes: "CON_PENDIENTES", cerrar: "CERRADO" },
  CERRADO: { reabrir: "CON_PENDIENTES" },
  CANCELADO: {},
} as const satisfies Record<EstadoEvento, Record<string, EstadoEvento>>;

export type Accion = "confirmarSalida" | "cancelar" | "sumarSalida" | "seguir" | "dejarPendientes" | "cerrar" | "reabrir";

export const NOMBRE_ESTADO: Record<EstadoEvento, string> = {
  PLANIFICADO: "Planificado",
  EN_CURSO: "En curso",
  CON_PENDIENTES: "Con pendientes",
  CERRADO: "Cerrado",
  CANCELADO: "Cancelado",
};

export function siguiente(estado: EstadoEvento, accion: Accion): EstadoEvento {
  const destino = (TRANSICIONES[estado] as Partial<Record<Accion, EstadoEvento>>)[accion];
  if (!destino) throw new ErrorDeNegocio(`No se puede: el evento está ${NOMBRE_ESTADO[estado].toLowerCase()}. Actualizá la página.`);
  return destino;
}
