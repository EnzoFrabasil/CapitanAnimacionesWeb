import { claveDia } from "@/lib/fechas";

// Reglas para elegir un producto. Sin base de datos: reciben todo lo que necesitan.

/** Lo mojado o sucio cuenta como listo para eventos que empiezan después de este plazo. */
export const HORAS_DE_LIMPIEZA = 24;

export interface Uso {
  eventoId: number;
  nombre: string;
  inicio: Date;
  fin: Date;
  cantidad: number;
}

export interface Disponibilidad {
  /** Cuántas se pueden elegir. */
  maximo: number;
  /** Cuántas quedan sin contar con que otro evento del mismo día las devuelva. */
  sinEsperar: number;
  /** Eventos con horario superpuesto que lo usan. */
  superpuestos: Uso[];
  /** Eventos del mismo día, en otro horario, que lo usan. */
  mismoDia: Uso[];
}

const seSuperponen = (a: { inicio: Date; fin: Date }, b: { inicio: Date; fin: Date }) => a.inicio < b.fin && b.inicio < a.fin;

const compartenDia = (a: { inicio: Date; fin: Date }, b: { inicio: Date; fin: Date }) =>
  claveDia(a.inicio) <= claveDia(b.fin) && claveDia(b.inicio) <= claveDia(a.fin);

/** Lo máximo que se usa a la vez dentro de la ventana (dos eventos seguidos pueden compartir la misma unidad). */
function pico(ventana: { inicio: Date; fin: Date }, usos: readonly Uso[]): number {
  const momentos = [ventana.inicio, ...usos.map((u) => u.inicio).filter((i) => i > ventana.inicio)];
  return Math.max(0, ...momentos.map((m) => usos.filter((u) => u.inicio <= m && m < u.fin).reduce((s, u) => s + u.cantidad, 0)));
}

export function calcular(ventana: { inicio: Date; fin: Date }, total: number, usos: readonly Uso[]): Disponibilidad {
  const superpuestos = usos.filter((u) => seSuperponen(ventana, u));
  const mismoDia = usos.filter((u) => !seSuperponen(ventana, u) && compartenDia(ventana, u));
  const delDia = [...superpuestos, ...mismoDia].reduce((s, u) => s + u.cantidad, 0);
  return { maximo: Math.max(0, total - pico(ventana, superpuestos)), sinEsperar: total - delDia, superpuestos, mismoDia };
}

/** La campanita: solo si otro evento lo usa ese día. No impide elegirlo. */
export function avisoPara(d: Pick<Disponibilidad, "maximo" | "sinEsperar"> & { otros: readonly string[] }, cantidad: number): string | null {
  if (cantidad <= 0 || cantidad > d.maximo || d.otros.length === 0) return null;
  const donde = d.otros.join(" y ");
  if (cantidad > d.sinEsperar) return `Cuidado: ese día también se usa en ${donde}. Puede demorarse.`;
  if (cantidad === d.sinEsperar) return `Te llevás lo último que queda: el resto se usa ese día en ${donde}.`;
  return null;
}
