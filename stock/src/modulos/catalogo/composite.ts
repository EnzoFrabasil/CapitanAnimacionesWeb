// Patrón Composite: el resto del sistema pide las piezas de algo sin preguntar
// si es un martillo o un tupper lleno. Solo describe qué hay adentro; dónde
// está cada pieza sale de los movimientos.

export interface Pieza {
  productoId: number;
  contenedorId: number | null;
  cantidad: number;
}

export interface Componente {
  piezas(cantidad: number): Pieza[];
}

export class ProductoSimple implements Componente {
  constructor(
    private readonly productoId: number,
    private readonly contenedorId: number | null = null,
  ) {}

  piezas(cantidad: number): Pieza[] {
    return cantidad > 0 ? [{ productoId: this.productoId, contenedorId: this.contenedorId, cantidad }] : [];
  }
}

export class Contenedor implements Componente {
  constructor(
    private readonly productoId: number,
    private readonly contenedorId: number | null,
    private readonly contenido: readonly { item: Componente; cantidad: number }[],
  ) {}

  piezas(cantidad: number): Pieza[] {
    if (cantidad <= 0) return [];
    return [
      { productoId: this.productoId, contenedorId: this.contenedorId, cantidad },
      ...this.contenido.flatMap((c) => c.item.piezas(c.cantidad)),
    ];
  }
}

/** Identifica un producto en un lugar: suelto ("7:0") o adentro de una caja ("7:3"). */
export const clave = (productoId: number, contenedorId: number | null) => `${productoId}:${contenedorId ?? 0}`;

/**
 * Arma el componente con lo que hay de verdad adentro (`filas`), no con lo que
 * debería haber: un tupper incompleto sale con lo que tiene.
 */
export function armar(productoId: number, contenedorId: number | null, filas: readonly Pieza[]): Componente {
  const adentro = filas.filter((f) => f.contenedorId === productoId && f.cantidad > 0);
  if (adentro.length === 0) return new ProductoSimple(productoId, contenedorId);
  return new Contenedor(
    productoId,
    contenedorId,
    adentro.map((f) => ({ item: armar(f.productoId, productoId, filas), cantidad: f.cantidad })),
  );
}

/** Junta las repetidas sumando cantidades. */
export function sumar(piezas: readonly Pieza[]): Pieza[] {
  const total = new Map<string, Pieza>();
  for (const p of piezas) {
    const k = clave(p.productoId, p.contenedorId);
    const previa = total.get(k);
    total.set(k, previa ? { ...previa, cantidad: previa.cantidad + p.cantidad } : { ...p });
  }
  return [...total.values()];
}
