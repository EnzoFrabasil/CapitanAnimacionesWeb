import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Vuelta, type Afuera } from "@/componentes/Vuelta";
import { eventoONada, pendientesConNombre } from "@/consultas/evento";
import { stock } from "@/lib/base";
import { clave } from "@/modulos/catalogo/composite";
import { exigirUsuario } from "@/modulos/identidad";

export const metadata: Metadata = { title: "Registrar vuelta" };

export default async function PaginaVuelta({ params }: PageProps<"/eventos/[id]/vuelta">) {
  await exigirUsuario();
  const evento = await eventoONada((await params).id);
  const [pendientes, opciones] = await Promise.all([pendientesConNombre(evento.id), stock.resultado.findMany({ where: { activo: true }, orderBy: { orden: "asc" } })]);
  const afuera = pendientes.filter((p) => p.ubicacion === "EN_EVENTO" && p.cantidad > 0);
  if (afuera.length === 0) redirect(`/eventos/${evento.id}`);
  const pieza = (p: (typeof afuera)[number]): Afuera => ({ clave: clave(p.productoId, p.contenedorId), productoId: p.productoId, contenedorId: p.contenedorId, nombre: p.nombre, fotoId: p.fotoId, cantidad: p.cantidad, consumible: p.consumible });
  // Cada caja con lo suyo; lo suelto, junto.
  const cajas = new Map<number, { caja: string | null; piezas: Afuera[] }>();
  const sueltos: Afuera[] = [];
  for (const p of afuera) {
    const id = p.contenedorId ?? (p.esCaja ? p.productoId : null);
    if (id === null) {
      sueltos.push(pieza(p));
      continue;
    }
    const g = cajas.get(id) ?? { caja: p.caja ?? p.nombre, piezas: [] };
    if (p.contenedorId === null) g.piezas.unshift({ ...pieza(p), nombre: `${p.nombre} (la caja)` });
    else g.piezas.push(pieza(p));
    cajas.set(id, g);
  }
  return (
    <div className="max-w-3xl">
      <Link href={`/eventos/${evento.id}`} className="text-sm font-medium text-marino underline">Volver al evento</Link>
      <h1 className="mt-2 text-3xl">¿Qué volvió?</h1>
      <p className="mt-1 mb-4">{evento.nombre}. Lo que no marques sigue figurando afuera.</p>
      <Vuelta eventoId={evento.id} grupos={[...(sueltos.length ? [{ caja: null, piezas: sueltos }] : []), ...cajas.values()]} opciones={opciones.map(({ id, nombre, exigeNota, soloConsumibles }) => ({ id, nombre, exigeNota, soloConsumibles }))} devuelto={opciones.find((o) => o.nombre === "Devuelto")!.id} />
    </div>
  );
}
