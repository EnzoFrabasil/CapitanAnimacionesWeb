import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { FormAccion } from "@/componentes/FormAccion";
import { Portada } from "@/componentes/Portada";
import { sesionActual } from "@/modulos/identidad";
import { ingresar } from "./acciones";

export const metadata: Metadata = { title: "Ingresar" };

export default async function Ingresar() {
  if (await sesionActual()) redirect("/");
  return (
    <Portada titulo="Control de stock">
      <FormAccion accion={ingresar} boton="Entrar" clase="boton-principal w-full">
        <label className="block">
          <span className="etiqueta">Email</span>
          <input name="email" type="email" required autoComplete="username" className="campo" />
        </label>
        <label className="block">
          <span className="etiqueta">Contraseña</span>
          <input name="password" type="password" required autoComplete="current-password" className="campo" />
        </label>
      </FormAccion>
    </Portada>
  );
}
