"use server";

import { z } from "zod";
import { ejecutar, idValido, texto, type Resultado } from "@/lib/accion";
import { exigirAdministrador } from "@/modulos/identidad";
import * as empleados from "@/modulos/identidad/empleados";

type Previo = Resultado | null;
const email = z.string().trim().toLowerCase().pipe(z.email("Ese email no es válido.").max(120, "Email demasiado largo."));
const nombre = (datos: FormData) => texto("Falta el nombre.", 80).parse(datos.get("nombre") ?? "");
const rol = (datos: FormData) => String(datos.get("rol") ?? "");
const aviso = (password: string) => `Contraseña para el primer ingreso: ${password}  Copiala y pasásela ahora: no se vuelve a mostrar.`;

export async function crearEmpleado(_p: Previo, datos: FormData): Promise<Resultado> {
  const quien = await exigirAdministrador();
  return ejecutar(async () => aviso(await empleados.darDeAlta(quien, { nombre: nombre(datos), email: email.parse(datos.get("email") ?? ""), rol: rol(datos) })));
}

export async function editarEmpleado(id: number, _p: Previo, datos: FormData): Promise<Resultado> {
  const quien = await exigirAdministrador();
  return ejecutar(async () => {
    await empleados.editar(quien, idValido.parse(id), { nombre: nombre(datos), rol: rol(datos) });
    return "Cambios guardados.";
  });
}

export async function cambiarAcceso(id: number, activo: boolean): Promise<Resultado> {
  const quien = await exigirAdministrador();
  return ejecutar(async () => {
    await empleados.cambiarAcceso(quien, idValido.parse(id), activo === true);
    return activo ? "Ya puede volver a entrar." : "Ya no puede entrar.";
  });
}

export async function generarPassword(id: number): Promise<Resultado> {
  const quien = await exigirAdministrador();
  return ejecutar(async () => aviso(await empleados.generarPassword(quien, idValido.parse(id))));
}
