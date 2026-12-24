import type { Metadata } from "next";
import Link from "next/link";
import { CamposEvento } from "@/componentes/CamposEvento";
import { FormAccion } from "@/componentes/FormAccion";
import { eventoONada } from "@/consultas/evento";
import { exigirEventos } from "@/modulos/identidad";
import { editarEvento } from "../../acciones";

export const metadata: Metadata = { title: "Editar evento" };

export default async function Editar({ params }: PageProps<"/eventos/[id]/editar">) {
  await exigirEventos();
  const evento = await eventoONada((await params).id);
  return (
    <div className="max-w-xl">
      <Link href={`/eventos/${evento.id}`} className="text-sm font-medium text-marino underline">Volver al evento</Link>
      <h1 className="mt-2 mb-4 text-3xl">Editar evento</h1>
      <FormAccion accion={editarEvento.bind(null, evento.id)} boton="Guardar cambios">
        <CamposEvento evento={evento} />
      </FormAccion>
    </div>
  );
}
