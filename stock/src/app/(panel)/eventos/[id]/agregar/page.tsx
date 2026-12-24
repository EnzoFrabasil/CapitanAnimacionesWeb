import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Elegir } from "@/componentes/Elegir";
import { elegiblesPara } from "@/consultas/catalogo";
import { eventoONada } from "@/consultas/evento";
import { stock } from "@/lib/base";
import { rango } from "@/lib/fechas";
import { clave } from "@/modulos/catalogo/composite";
import { exigirEventos } from "@/modulos/identidad";

export const metadata: Metadata = { title: "Elegir productos" };

export default async function Agregar({ params }: PageProps<"/eventos/[id]/agregar">) {
  await exigirEventos();
  const evento = await eventoONada((await params).id);
  if (evento.estado === "CERRADO" || evento.estado === "CANCELADO") redirect(`/eventos/${evento.id}`);
  const planificado = evento.estado === "PLANIFICADO";
  const [productos, reservas] = await Promise.all([elegiblesPara(evento), planificado ? stock.reserva.findMany({ where: { eventoId: evento.id } }) : []]);
  const inicial = Object.fromEntries(reservas.map((r) => [clave(r.productoId, r.contenedorId), r.cantidad]));
  return (
    <>
      <h1 className="text-3xl">{planificado ? "¿Qué van a llevar?" : "Sumar algo a la salida"}</h1>
      <p className="mt-1 mb-4">{evento.nombre}, {rango(evento.inicio, evento.fin)}</p>
      <Elegir key={JSON.stringify(inicial)} eventoId={evento.id} productos={productos} inicial={inicial} modo={planificado ? "reserva" : "salida"} />
    </>
  );
}
