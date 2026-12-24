import type { Metadata } from "next";
import { CamposProducto } from "@/componentes/CamposProducto";
import { ElegirFoto } from "@/componentes/ElegirFoto";
import { FormAccion } from "@/componentes/FormAccion";
import { stock } from "@/lib/base";
import { exigirAdministrador } from "@/modulos/identidad";
import { crearProducto } from "../acciones";

export const metadata: Metadata = { title: "Nuevo producto" };

export default async function NuevoProducto() {
  await exigirAdministrador();
  const categorias = await stock.categoria.findMany({ orderBy: { nombre: "asc" } });
  return (
    <div className="max-w-xl">
      <h1 className="mb-4 text-3xl">Nuevo producto</h1>
      <FormAccion accion={crearProducto} boton="Crear producto" className="space-y-4">
        <CamposProducto categorias={categorias.map((c) => c.nombre)} />
        <label className="block">
          <span className="etiqueta">¿Cuántos hay?</span>
          <input name="cantidad" type="number" inputMode="numeric" min={0} max={9999} defaultValue={1} required className="campo max-w-32" />
        </label>
        <ElegirFoto />
      </FormAccion>
      <p className="mt-4 text-sm">Si es una caja o un tupper, primero crealo y después le agregás lo que tiene adentro.</p>
    </div>
  );
}
