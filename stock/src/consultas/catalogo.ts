import "server-only";
import type { EventoStock } from "@/generated/prisma/client";
import { stock } from "@/lib/base";
import { clave } from "@/modulos/catalogo/composite";
import { existencias } from "@/modulos/movimientos";
import { panorama } from "@/modulos/reservas";

/** Algo que se puede elegir para un evento: un producto suelto, una caja o una pieza de una caja. */
export interface Elegible {
  clave: string;
  productoId: number;
  contenedorId: number | null;
  nombre: string;
  categoria: string;
  fotoId: string | null;
  maximo: number;
  sinEsperar: number;
  otros: string[];
  /** Por qué no se puede elegir. */
  motivo: string | null;
  falta: string[];
  piezas: Elegible[];
  sugeridos: { clave: string; nombre: string }[];
}

export async function elegiblesPara(evento: EventoStock): Promise<Elegible[]> {
  const [productos, vista] = await Promise.all([
    stock.producto.findMany({
      where: { activo: true },
      include: { categoria: true, contenido: { include: { contenido: { include: { categoria: true } } } }, sugeridos: { include: { sugerido: true } } },
      orderBy: { nombre: "asc" },
    }),
    panorama(stock, evento),
  ]);
  const cuanto = (productoId: number, contenedorId: number | null, ...lugares: string[]) =>
    vista.existencias.filter((e) => e.productoId === productoId && e.contenedorId === contenedorId && lugares.includes(e.ubicacion)).reduce((s, e) => s + e.cantidad, 0);

  const armarUno = (p: { id: number; nombre: string; fotoId: string | null; categoria: { nombre: string } }, contenedorId: number | null): Elegible => {
    const d = vista.de(p.id, contenedorId);
    let motivo: string | null = null;
    if (d.maximo === 0) {
      if (d.superpuestos.length > 0) motivo = `Se usa en ${d.superpuestos.map((u) => u.nombre).join(" y ")} en ese horario`;
      else if (cuanto(p.id, contenedorId, "POR_LIMPIAR") > 0) motivo = "Está mojado o sucio";
      else if (cuanto(p.id, contenedorId, "FUERA_DE_USO") > 0) motivo = "Está roto";
      else if (cuanto(p.id, contenedorId, "FALTANTE") > 0) motivo = "No aparece desde otro evento";
      else motivo = "No hay";
    }
    return {
      clave: clave(p.id, contenedorId),
      productoId: p.id,
      contenedorId,
      nombre: p.nombre,
      categoria: p.categoria.nombre,
      fotoId: p.fotoId,
      maximo: d.maximo,
      sinEsperar: d.sinEsperar,
      otros: [...d.superpuestos, ...d.mismoDia].map((u) => u.nombre),
      motivo,
      falta: [],
      piezas: [],
      sugeridos: [],
    };
  };

  const adentro = new Set(productos.flatMap((p) => p.contenido.map((c) => c.contenidoId)));
  return productos
    .map((p) => ({
      ...armarUno(p, null),
      falta: p.contenido
        .map((c) => ({ nombre: c.contenido.nombre, faltan: c.cantidad - cuanto(c.contenidoId, p.id, "DISPONIBLE", "EN_EVENTO") }))
        .filter((c) => c.faltan > 0)
        .map((c) => (c.faltan > 1 ? `${c.faltan} ${c.nombre}` : c.nombre)),
      piezas: p.contenido.map((c) => armarUno(c.contenido, p.id)).sort((a, b) => a.nombre.localeCompare(b.nombre)),
      sugeridos: p.sugeridos.map((s) => ({ clave: clave(s.sugeridoId, null), nombre: s.sugerido.nombre })),
    }))
    // Lo que solo existe adentro de una caja se elige desde la caja.
    .filter((p) => !adentro.has(p.productoId) || cuanto(p.productoId, null, "DISPONIBLE", "EN_EVENTO", "POR_LIMPIAR", "FUERA_DE_USO", "FALTANTE") > 0);
}

/** Todo el depósito, con cuántos hay en cada lugar. */
export async function deposito() {
  const [productos, hay] = await Promise.all([
    stock.producto.findMany({ include: { categoria: true, contenido: { select: { contenidoId: true, cantidad: true } }, _count: { select: { dentroDe: true } } }, orderBy: { nombre: "asc" } }),
    existencias(stock),
  ]);
  return productos.map((p) => {
    const suyas = hay.filter((e) => e.productoId === p.id);
    const en = (lugar: string) => suyas.filter((e) => e.ubicacion === lugar).reduce((s, e) => s + e.cantidad, 0);
    return {
      id: p.id,
      nombre: p.nombre,
      descripcion: p.descripcion,
      categoria: p.categoria.nombre,
      fotoId: p.fotoId,
      activo: p.activo,
      esCaja: p.contenido.length > 0,
      incompleta: p.contenido.some((c) => {
        const adentro = hay.filter((e) => e.productoId === c.contenidoId && e.contenedorId === p.id && (e.ubicacion === "DISPONIBLE" || e.ubicacion === "EN_EVENTO"));
        return adentro.reduce((s, e) => s + e.cantidad, 0) < c.cantidad;
      }),
      soloEnCajas: p._count.dentroDe > 0 && !suyas.some((e) => e.contenedorId === null && e.ubicacion !== "BAJA"),
      disponible: en("DISPONIBLE"),
      enEvento: en("EN_EVENTO"),
      porLimpiar: en("POR_LIMPIAR"),
      roto: en("FUERA_DE_USO"),
      faltante: en("FALTANTE"),
    };
  });
}
