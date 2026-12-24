"use server";

import { recuperar } from "@/aplicacion/deposito";
import { ejecutar, idValido, texto, type Resultado } from "@/lib/accion";
import { exigirLimpieza } from "@/modulos/identidad";
import { z } from "zod";

const cantidadValida = z.coerce.number("Falta la cantidad.").int("Usá números enteros.").min(1, "La cantidad mínima es 1.").max(9999);
const leer = (productoId: number, contenedorId: number | null, datos: FormData) => ({
  productoId: idValido.parse(productoId),
  contenedorId: idValido.nullable().parse(contenedorId),
  cantidad: cantidadValida.parse(datos.get("cantidad")),
});

export async function yaEstaLimpio(productoId: number, contenedorId: number | null, _p: Resultado | null, datos: FormData): Promise<Resultado> {
  const quien = await exigirLimpieza();
  return ejecutar(async () => {
    await recuperar(quien, leer(productoId, contenedorId, datos), "POR_LIMPIAR", "DISPONIBLE", null);
    return "Listo: ya se puede volver a llevar.";
  });
}

export async function estaRoto(productoId: number, contenedorId: number | null, _p: Resultado | null, datos: FormData): Promise<Resultado> {
  const quien = await exigirLimpieza();
  return ejecutar(async () => {
    await recuperar(quien, leer(productoId, contenedorId, datos), "POR_LIMPIAR", "FUERA_DE_USO", texto("Contá qué tiene roto.", 300).parse(datos.get("nota") ?? ""));
    return "Avisado: lo decide un administrador.";
  });
}
