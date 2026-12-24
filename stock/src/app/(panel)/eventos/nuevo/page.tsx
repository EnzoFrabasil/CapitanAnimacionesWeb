import type { Metadata } from "next";
import { CamposEvento } from "@/componentes/CamposEvento";
import { FormAccion } from "@/componentes/FormAccion";
import { exigirUsuario } from "@/modulos/identidad";
import { crearEvento } from "../acciones";

export const metadata: Metadata = { title: "Nuevo evento" };

export default async function NuevoEvento() {
  await exigirUsuario();
  return (
    <div className="max-w-xl">
      <h1 className="mb-4 text-3xl">Nuevo evento</h1>
      <FormAccion accion={crearEvento} boton="Crear y elegir qué llevar">
        <CamposEvento />
      </FormAccion>
    </div>
  );
}
