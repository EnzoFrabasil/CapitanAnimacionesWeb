import type { Metadata } from "next";
import { FormAccion } from "@/componentes/FormAccion";
import { Vacio } from "@/componentes/piezas";
import { fechaYHora } from "@/lib/fechas";
import { exigirAdministrador } from "@/modulos/identidad";
import { empleados } from "@/modulos/identidad/empleados";
import { ROLES_DE_STOCK } from "@/modulos/identidad/roles";
import { cambiarAcceso, crearEmpleado, editarEmpleado, generarPassword } from "./acciones";

export const metadata: Metadata = { title: "Empleados" };

const Nombre = ({ valor }: { valor?: string }) => (
  <label className="block">
    <span className="etiqueta">Nombre</span>
    <input name="nombre" required maxLength={80} defaultValue={valor} autoComplete="off" className="campo" />
  </label>
);

const Rol = ({ valor = "empleado" }: { valor?: string }) => (
  <fieldset>
    <legend className="etiqueta">¿Qué puede hacer?</legend>
    <div className="space-y-2">
      {ROLES_DE_STOCK.map((r) => (
        <label key={r.clave} className="flex items-start gap-3">
          <input type="radio" name="rol" value={r.clave} defaultChecked={r.clave === valor} className="mt-1 size-5 shrink-0 accent-marino" />
          <span><span className="font-medium text-marino">{r.nombre}</span><span className="block text-sm">{r.descripcion}</span></span>
        </label>
      ))}
    </div>
  </fieldset>
);

export default async function Empleados() {
  await exigirAdministrador();
  const lista = await empleados();
  return (
    <>
      <h1 className="text-3xl">Empleados</h1>
      <p className="mt-1 mb-5">Cada persona con su propio usuario: lo que se hace con una cuenta queda a su nombre. Los administradores se manejan desde el panel de la colonia.</p>
      <div className="grid items-start gap-5 lg:grid-cols-[22rem_1fr]">
        <section className="tarjeta">
          <h2 className="mb-3 text-xl">Dar de alta</h2>
          <FormAccion accion={crearEmpleado} boton="Crear empleado" className="space-y-4">
            <Nombre />
            <label className="block">
              <span className="etiqueta">Email</span>
              <input name="email" type="email" required maxLength={120} autoComplete="off" className="campo" />
            </label>
            <Rol />
          </FormAccion>
        </section>
        <section>
          {lista.length === 0 && <Vacio>Todavía no hay empleados.</Vacio>}
          <ul className="space-y-3">
            {lista.map((e) => (
              <li key={e.id} className="tarjeta">
                <p className="font-semibold text-marino">{e.nombre}{!e.activo && <span className="ml-2 rounded-full bg-rojo/12 px-2.5 py-1 text-xs text-[#a82414]">Sin acceso</span>}</p>
                <p className="text-sm break-words">{e.email}. {e.rol.nombre}</p>
                <p className="text-sm">{e.ultimoIngreso ? `Último ingreso: ${fechaYHora(e.ultimoIngreso)}` : "Todavía no entró"}{e.debeCambiarPassword && e.ultimoIngreso && ", falta que cambie la contraseña"}</p>
                <details className="mt-2">
                  <summary className="py-1 text-sm font-medium text-marino">Cambiar datos o acceso</summary>
                  <div className="mt-2 space-y-4">
                    <FormAccion key={`${e.nombre}-${e.rol.clave}`} accion={editarEmpleado.bind(null, e.id)} boton="Guardar cambios" className="space-y-4">
                      <Nombre valor={e.nombre} />
                      <Rol valor={e.rol.clave} />
                    </FormAccion>
                    <div className="flex flex-wrap items-start gap-3 border-t border-marino/10 pt-4">
                      <FormAccion accion={generarPassword.bind(null, e.id)} boton="Generar otra contraseña" clase="boton-secundario" />
                      <FormAccion accion={cambiarAcceso.bind(null, e.id, !e.activo)} boton={e.activo ? "Quitar acceso" : "Volver a dar acceso"} clase={e.activo ? "boton-peligro" : "boton-secundario"} />
                    </div>
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
