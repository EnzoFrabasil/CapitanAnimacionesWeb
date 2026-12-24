// Cómo se lee cada hecho del registro.
const ACCIONES: Record<string, string> = {
  "stock.inventario.cargar": "cargó el inventario inicial",
  "stock.evento.crear": "creó el evento",
  "stock.evento.editar": "editó el evento",
  "stock.evento.estado": "cambió la etapa del evento",
  "stock.reserva.cambiar": "cambió la lista reservada",
  "stock.salida.confirmar": "confirmó una salida",
  "stock.salida.tarde": "declaró tarde algo que ya se habían llevado",
  "stock.vuelta.registrar": "registró una vuelta",
  "stock.operacion.verificar": "verificó una carga",
  "stock.faltante.aparecio": "avisó que apareció un faltante",
  "stock.faltante.perdido": "dio por perdido un faltante",
  "stock.reclamo.aceptar": "aceptó un reclamo",
  "stock.reclamo.rechazar": "rechazó un reclamo",
  "stock.producto.crear": "creó un producto",
  "stock.producto.editar": "editó un producto",
  "stock.producto.foto": "cambió la foto de un producto",
  "stock.producto.quitarFoto": "quitó la foto de un producto",
  "stock.producto.eliminar": "eliminó un producto",
  "stock.producto.recuperar": "recuperó un producto",
  "stock.cantidad.sumar": "sumó unidades",
  "stock.cantidad.restar": "dio de baja unidades",
  "stock.caja.agregar": "agregó algo a una caja",
  "stock.caja.sacar": "sacó algo de una caja",
  "stock.limpieza.listo": "avisó que algo ya está limpio",
  "stock.limpieza.roto": "encontró algo roto al limpiar",
  "stock.roto.arreglado": "avisó que algo se arregló",
  "stock.empleado.crear": "dio de alta a un empleado",
  "stock.empleado.editar": "cambió los datos de un empleado",
  "stock.empleado.activar": "volvió a dar acceso a un empleado",
  "stock.empleado.desactivar": "le quitó el acceso a un empleado",
  "stock.empleado.password": "le generó otra contraseña a un empleado",
  "stock.roto.descartar": "descartó algo roto",
};
export const describir = (accion: string) => ACCIONES[accion] ?? accion;

const ETIQUETAS: Record<string, string> = {
  antes: "Antes", despues: "Después", lleva: "Lleva", vuelve: "Vuelve", noLlevoLoReservado: "Reservado y no llevado", avisos: "Avisos que vio", cambios: "Cambios",
  reservado: "Reservado", decision: "Decisión", descripcion: "Descripción", direccion: "Dirección", categoria: "Categoría", consumible: "Se gasta", operacion: "Operación",
};
const etiqueta = (k: string) => ETIQUETAS[k] ?? k.charAt(0).toUpperCase() + k.slice(1);

function valor(v: unknown): string {
  if (v === null || v === undefined || v === "") return "vacío";
  if (typeof v === "boolean") return v ? "sí" : "no";
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}T.*Z$/.test(v)) return new Intl.DateTimeFormat("es-AR", { timeZone: "America/Argentina/Buenos_Aires", dateStyle: "short", timeStyle: "short", hourCycle: "h23" }).format(new Date(v));
  if (typeof v !== "object") return String(v);
  const o = v as Record<string, unknown>;
  if ("antes" in o && "despues" in o) return `${"producto" in o ? `${valor(o.producto)} ` : ""}de ${valor(o.antes)} a ${valor(o.despues)}`;
  if ("producto" in o && "cantidad" in o) return `${valor(o.cantidad)} ${valor(o.producto)}${o.resultado ? ` (${valor(o.resultado)}${o.nota ? `: ${valor(o.nota)}` : ""})` : ""}`;
  if ("producto" in o && "reservado" in o) return `${valor(o.producto)}: reservó ${valor(o.reservado)}, llevó ${valor(o.lleva)}`;
  return Object.entries(o).map(([k, x]) => `${etiqueta(k)} ${valor(x)}`).join("; ");
}

/** Renglones "Etiqueta: valor" con lo que se guardó, sin lo vacío. */
export function detalles(detalle: unknown): { etiqueta: string; valor: string }[] {
  if (!detalle || typeof detalle !== "object") return [];
  return Object.entries(detalle)
    .filter(([, v]) => v !== null && !(Array.isArray(v) && v.length === 0))
    .map(([k, v]) => ({ etiqueta: etiqueta(k), valor: Array.isArray(v) ? v.map(valor).join(", ") : valor(v) }));
}
