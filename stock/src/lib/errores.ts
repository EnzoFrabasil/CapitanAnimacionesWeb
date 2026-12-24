/** Algo que la persona puede entender y resolver. El mensaje se le muestra tal cual. */
export class ErrorDeNegocio extends Error {}

// Lo que rechaza la base (ver la migración), dicho para quien usa la aplicación.
const DE_LA_BASE: readonly (readonly [string, string])[] = [
  ["STOCK_INSUFICIENTE", "La cantidad ya no está disponible: otra persona la movió recién. Actualizá la página y revisá la lista."],
  ["STOCK_MISMA_PERSONA", "No podés verificar algo que cargaste vos: tiene que hacerlo otra persona."],
  ["STOCK_RECLAMO_RESUELTO", "Ese reclamo ya lo resolvió otra persona."],
  ["STOCK_CIRCULO", "Esa caja ya está adentro de la otra: no se pueden contener entre sí."],
  ["STOCK_SOLO_AGREGAR", "El historial no se puede cambiar."],
];

/** Mensaje para mostrar, o null si es un error inesperado. */
export function mensajeDeError(e: unknown): string | null {
  if (e instanceof ErrorDeNegocio) return e.message;
  const texto = e instanceof Error ? `${e.message} ${JSON.stringify((e as { meta?: unknown }).meta ?? "")}` : "";
  const conocido = DE_LA_BASE.find(([codigo]) => texto.includes(codigo));
  if (conocido) return conocido[1];
  if ((e as { code?: string })?.code === "P2002") return "Ya existe uno con ese nombre.";
  return null;
}
