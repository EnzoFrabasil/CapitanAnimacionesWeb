import type { TipoOperacion, Ubicacion } from "@/generated/prisma/enums";
import { claveDia } from "@/lib/fechas";
import { clave } from "@/modulos/catalogo/composite";

// Cuentas sobre los movimientos ya guardados. Sin base de datos: solo lee lo que recibe.

export interface Hecho {
  productoId: number;
  contenedorId: number | null;
  cantidad: number;
  desde: Ubicacion;
  hacia: Ubicacion;
  tipo: TipoOperacion;
  evento: { id: number; inicio: Date; fin: Date } | null;
}

export interface Uso {
  productoId: number;
  contenedorId: number | null;
  eventos: number;
  unidades: number;
}

/** Lo que salió a cada evento, descontando los reclamos aceptados (no se lo habían llevado). */
function llevado(hechos: readonly Hecho[]) {
  const total = new Map<string, Hecho & { evento: NonNullable<Hecho["evento"]> }>();
  for (const h of hechos) {
    const signo = h.tipo === "SALIDA" ? 1 : h.tipo === "CORRECCION" ? -1 : 0;
    if (!signo || !h.evento) continue;
    const k = `${h.evento.id}/${clave(h.productoId, h.contenedorId)}`;
    const previo = total.get(k);
    total.set(k, { ...h, evento: h.evento, cantidad: (previo?.cantidad ?? 0) + signo * h.cantidad });
  }
  return [...total.values()].filter((l) => l.cantidad > 0);
}

export function usos(hechos: readonly Hecho[]): Uso[] {
  const total = new Map<string, Uso>();
  for (const l of llevado(hechos)) {
    const k = clave(l.productoId, l.contenedorId);
    const previo = total.get(k) ?? { productoId: l.productoId, contenedorId: l.contenedorId, eventos: 0, unidades: 0 };
    total.set(k, { ...previo, eventos: previo.eventos + 1, unidades: previo.unidades + l.cantidad });
  }
  return [...total.values()].sort((a, b) => b.eventos - a.eventos || b.unidades - a.unidades);
}

export const eventosConSalida = (hechos: readonly Hecho[]) => new Set(llevado(hechos).map((l) => l.evento.id)).size;

/**
 * Días en que dos o más eventos usaron, entre todos, todas las unidades que hay.
 * Son los productos donde comprar otro evitaría demoras.
 */
export function diasAlLimite(hechos: readonly Hecho[], cuantosHay: (productoId: number) => number): Map<number, number> {
  const porDia = new Map<string, { productoId: number; eventos: number; unidades: number }>();
  for (const l of llevado(hechos)) {
    if (l.contenedorId !== null) continue;
    const ultimo = claveDia(l.evento.fin);
    for (let d = l.evento.inicio; claveDia(d) <= ultimo; d = new Date(d.getTime() + 86_400_000)) {
      const k = `${l.productoId}/${claveDia(d)}`;
      const previo = porDia.get(k) ?? { productoId: l.productoId, eventos: 0, unidades: 0 };
      porDia.set(k, { ...previo, eventos: previo.eventos + 1, unidades: previo.unidades + l.cantidad });
    }
  }
  const dias = new Map<number, number>();
  for (const d of porDia.values()) {
    if (d.eventos > 1 && d.unidades >= cuantosHay(d.productoId)) dias.set(d.productoId, (dias.get(d.productoId) ?? 0) + 1);
  }
  return dias;
}

export interface Problema {
  productoId: number;
  noAparecio: number;
  perdido: number;
  roto: number;
}

/** Cuántas veces cada producto no apareció, se perdió del todo o se rompió. */
export function problemas(hechos: readonly Hecho[]): Problema[] {
  const total = new Map<number, Problema>();
  for (const h of hechos) {
    const p = total.get(h.productoId) ?? { productoId: h.productoId, noAparecio: 0, perdido: 0, roto: 0 };
    if (h.hacia === "FALTANTE") p.noAparecio += h.cantidad;
    // Un reclamo aceptado no fue un faltante: nunca había salido.
    if (h.tipo === "CORRECCION" && h.desde === "FALTANTE") p.noAparecio -= h.cantidad;
    if (h.desde === "FALTANTE" && h.hacia === "BAJA") p.perdido += h.cantidad;
    if (h.hacia === "FUERA_DE_USO") p.roto += h.cantidad;
    total.set(h.productoId, p);
  }
  return [...total.values()].filter((p) => p.noAparecio > 0 || p.perdido > 0 || p.roto > 0).sort((a, b) => b.perdido - a.perdido || b.roto + b.noAparecio - (a.roto + a.noAparecio));
}

/** Insumos gastados en eventos. */
export function gastado(hechos: readonly Hecho[]): Map<number, number> {
  const total = new Map<number, number>();
  for (const h of hechos) if (h.desde === "EN_EVENTO" && h.hacia === "BAJA") total.set(h.productoId, (total.get(h.productoId) ?? 0) + h.cantidad);
  return total;
}
