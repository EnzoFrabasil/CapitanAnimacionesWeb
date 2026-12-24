import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ConfirmarSalida } from "@/componentes/ConfirmarSalida";
import { eventoONada } from "@/consultas/evento";
import { stock } from "@/lib/base";
import { clave } from "@/modulos/catalogo/composite";
import { exigirEventos } from "@/modulos/identidad";
import { existencias } from "@/modulos/movimientos";

export const metadata: Metadata = { title: "Confirmar salida" };

export default async function Salida({ params }: PageProps<"/eventos/[id]/salida">) {
  await exigirEventos();
  const evento = await eventoONada((await params).id);
  if (evento.estado !== "PLANIFICADO") redirect(`/eventos/${evento.id}`);
  const [reservas, hay] = await Promise.all([
    stock.reserva.findMany({ where: { eventoId: evento.id }, include: { producto: { include: { contenido: { include: { contenido: true } } } }, contenedor: true }, orderBy: { producto: { nombre: "asc" } } }),
    existencias(stock),
  ]);
  const disponible = new Map(hay.filter((e) => e.ubicacion === "DISPONIBLE").map((e) => [clave(e.productoId, e.contenedorId), e.cantidad]));
  if (reservas.length === 0) redirect(`/eventos/${evento.id}/agregar`);
  return (
    <div className="max-w-2xl">
      <Link href={`/eventos/${evento.id}`} className="text-sm font-medium text-marino underline">Volver al evento</Link>
      <h1 className="mt-2 text-3xl">¿Qué te llevás?</h1>
      <p className="mt-1 mb-4">{evento.nombre}. Controlá cada cosa mientras la cargás.</p>
      <ConfirmarSalida
        eventoId={evento.id}
        lineas={reservas.map((r) => ({
          clave: clave(r.productoId, r.contenedorId),
          productoId: r.productoId,
          contenedorId: r.contenedorId,
          nombre: r.producto.nombre,
          caja: r.contenedor?.nombre ?? null,
          fotoId: r.producto.fotoId,
          reservado: r.cantidad,
          ahora: disponible.get(clave(r.productoId, r.contenedorId)) ?? 0,
          falta: r.producto.contenido.filter((c) => (disponible.get(clave(c.contenidoId, r.productoId)) ?? 0) < c.cantidad).map((c) => c.contenido.nombre),
        }))}
      />
    </div>
  );
}
