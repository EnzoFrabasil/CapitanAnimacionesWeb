import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { guardarPassword } from "@/app/ingresar/acciones";
import { FormAccion } from "@/componentes/FormAccion";
import { Portada } from "@/componentes/Portada";
import { sesionActual } from "@/modulos/identidad";

export const metadata: Metadata = { title: "Mi contraseña" };

const Clave = ({ nombre, etiqueta, auto }: { nombre: string; etiqueta: string; auto: string }) => (
  <label className="block">
    <span className="etiqueta">{etiqueta}</span>
    <input name={nombre} type="password" required autoComplete={auto} className="campo" />
  </label>
);

export default async function Cuenta() {
  const sesion = await sesionActual();
  if (!sesion) redirect("/ingresar");
  return (
    <Portada titulo="Cambiar mi contraseña">
      {sesion.debeCambiarPassword && <p className="mb-4 text-sm">Tu contraseña la eligió otra persona. Poné una que solo sepas vos: todo lo que se haga con tu cuenta queda a tu nombre.</p>}
      <FormAccion accion={guardarPassword} boton="Guardar" clase="boton-principal w-full">
        <Clave nombre="actual" etiqueta="Contraseña actual" auto="current-password" />
        <Clave nombre="nueva" etiqueta="Contraseña nueva (10 caracteres o más)" auto="new-password" />
        <Clave nombre="repetida" etiqueta="Repetí la nueva" auto="new-password" />
      </FormAccion>
      {!sesion.debeCambiarPassword && <Link href="/" className="mt-4 block text-center text-sm font-medium text-marino underline">Volver</Link>}
    </Portada>
  );
}
