"use server";

import { ejecutar, idValido, texto, type Resultado } from "@/lib/accion";
import * as control from "@/modulos/control";
import { exigirAdministrador } from "@/modulos/identidad";

export async function resolverReclamo(id: number, aceptado: boolean, _p: Resultado | null, datos: FormData): Promise<Resultado> {
  const quien = await exigirAdministrador();
  return ejecutar(async () => {
    await control.resolverReclamo(quien, idValido.parse(id), aceptado === true, texto("Contá en qué te basaste.", 300).parse(datos.get("nota") ?? ""));
    return aceptado ? "Reclamo aceptado: volvió a estar disponible." : "Reclamo rechazado: queda como pérdida.";
  });
}
