import "server-only";
import { deposito } from "@/consultas/catalogo";
import { stock } from "@/lib/base";
import { diasAlLimite, eventosConSalida, gastado, problemas, usos } from "@/modulos/analiticas/calculo";

export async function analiticas(dias: number | null, categoria: string | null) {
  const desde = dias ? new Date(Date.now() - dias * 86_400_000) : null;
  const [productos, movimientos] = await Promise.all([
    deposito(),
    stock.movimiento.findMany({
      where: { operacion: { ...(desde ? { ocurrioEn: { gte: desde } } : {}) } },
      select: { productoId: true, contenedorId: true, cantidad: true, desde: true, hacia: true, operacion: { select: { tipo: true, evento: { select: { id: true, inicio: true, fin: true } } } } },
    }),
  ]);
  const elegidos = productos.filter((p) => !categoria || p.categoria === categoria);
  const porId = new Map(elegidos.map((p) => [p.id, p]));
  const hechos = movimientos.filter((m) => porId.has(m.productoId)).map(({ operacion, ...m }) => ({ ...m, tipo: operacion.tipo, evento: operacion.evento }));
  const enUso = (id: number) => {
    const p = porId.get(id);
    return p ? p.disponible + p.enEvento + p.porLimpiar : 0;
  };

  // Lo que va adentro de una caja no se cuenta aparte: se cuenta la caja.
  const sueltos = usos(hechos).filter((u) => u.contenedorId === null);
  const usados = new Set(sueltos.map((u) => u.productoId));
  const consumo = gastado(hechos);
  const suma = (campo: "disponible" | "enEvento" | "porLimpiar" | "roto" | "faltante") => elegidos.reduce((s, p) => s + Math.max(0, p[campo]), 0);

  return {
    categorias: [...new Set(productos.map((p) => p.categoria))].sort((a, b) => a.localeCompare(b)),
    eventos: eventosConSalida(hechos),
    hoy: { disponible: suma("disponible"), enEvento: suma("enEvento"), porLimpiar: suma("porLimpiar"), roto: suma("roto"), faltante: suma("faltante") },
    masUsados: sueltos.map((u) => ({ ...u, nombre: porId.get(u.productoId)!.nombre })),
    alLimite: [...diasAlLimite(hechos, enUso)].map(([id, n]) => ({ id, nombre: porId.get(id)!.nombre, dias: n, hay: enUso(id) })).sort((a, b) => b.dias - a.dias),
    problemas: problemas(hechos).map((p) => ({ ...p, nombre: porId.get(p.productoId)!.nombre })),
    insumos: elegidos
      .filter((p) => consumo.has(p.id))
      .map((p) => ({ id: p.id, nombre: p.nombre, gastado: consumo.get(p.id)!, quedan: p.disponible }))
      .sort((a, b) => a.quedan - b.quedan),
    sinUso: elegidos.filter((p) => p.activo && !p.soloEnCajas && !usados.has(p.id)).map((p) => ({ id: p.id, nombre: p.nombre })),
  };
}
