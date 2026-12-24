"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import * as uso from "@/aplicacion/evento";
import { ejecutar, idValido, pieza, texto, textoOpcional, type Resultado } from "@/lib/accion";
import { ErrorDeNegocio } from "@/lib/errores";
import { deInput } from "@/lib/fechas";
import { verificar } from "@/modulos/control";
import type { DatosEvento } from "@/modulos/eventos";
import { exigirAdministrador, exigirUsuario } from "@/modulos/identidad";

type Previo = Resultado | null;
const nota = (datos: FormData, falta = "Falta la explicación.") => texto(falta, 300).parse(datos.get("nota") ?? "");

function leerEvento(datos: FormData): DatosEvento {
  const inicio = deInput(String(datos.get("inicio")));
  const fin = deInput(String(datos.get("fin")));
  if (!inicio || !fin) throw new ErrorDeNegocio("Completá cuándo empieza y cuándo termina.");
  if (fin <= inicio) throw new ErrorDeNegocio("El evento tiene que terminar después de empezar.");
  return {
    nombre: texto("Ponele un nombre al evento.", 120).parse(datos.get("nombre") ?? ""),
    inicio,
    fin,
    cliente: textoOpcional(120).parse(datos.get("cliente")),
    direccion: textoOpcional(200).parse(datos.get("direccion")),
  };
}

export async function crearEvento(_p: Previo, datos: FormData): Promise<Resultado> {
  const quien = await exigirUsuario();
  return ejecutar(async () => {
    const evento = await uso.crearEvento(quien, leerEvento(datos));
    redirect(`/eventos/${evento.id}/agregar`);
  });
}

export async function editarEvento(id: number, _p: Previo, datos: FormData): Promise<Resultado> {
  const quien = await exigirUsuario();
  return ejecutar(async () => {
    await uso.editarEvento(quien, idValido.parse(id), leerEvento(datos));
    redirect(`/eventos/${id}`);
  });
}

export async function cancelarEvento(id: number, _p: Previo, datos: FormData): Promise<Resultado> {
  const quien = await exigirUsuario();
  return ejecutar(async () => {
    await uso.cancelarEvento(quien, idValido.parse(id), nota(datos));
    return "Evento cancelado.";
  });
}

const piezas = z.array(pieza).max(500);

export async function reservar(id: number, elegidas: unknown): Promise<Resultado> {
  const quien = await exigirUsuario();
  return ejecutar(async () => {
    await uso.reservar(quien, idValido.parse(id), piezas.parse(elegidas));
    redirect(`/eventos/${id}`);
  });
}

export async function confirmarSalida(id: number, elegidas: unknown, motivoTarde?: string | null): Promise<Resultado> {
  const quien = await exigirUsuario();
  return ejecutar(async () => {
    const tarde = motivoTarde == null ? undefined : { motivo: texto("Contá por qué no lo anotaron antes.", 300).parse(motivoTarde) };
    await uso.confirmarSalida(quien, idValido.parse(id), piezas.parse(elegidas), tarde);
    redirect(`/eventos/${id}`);
  });
}

const vuelta = z
  .array(pieza.extend({ cantidad: z.number().int().positive().max(9999), resultado: z.union([z.literal("reclamo"), idValido]), nota: textoOpcional() }))
  .max(1000);

export async function registrarVuelta(id: number, lineas: unknown): Promise<Resultado> {
  const quien = await exigirUsuario();
  return ejecutar(async () => {
    await uso.registrarVuelta(quien, idValido.parse(id), vuelta.parse(lineas));
    redirect(`/eventos/${id}`);
  });
}

export async function verificarOperacion(operacionId: number, coincide: boolean, _p: Previo, datos: FormData): Promise<Resultado> {
  const quien = await exigirUsuario();
  return ejecutar(async () => {
    await verificar(quien, idValido.parse(operacionId), coincide === true, textoOpcional().parse(datos.get("nota")));
    return "Verificación guardada.";
  });
}

type Pieza = z.infer<typeof pieza>;

export async function aparecio(id: number, p: Pieza, _p: Previo, datos: FormData): Promise<Resultado> {
  const quien = await exigirUsuario();
  return ejecutar(async () => {
    await uso.resolverFaltante(quien, idValido.parse(id), pieza.parse(p), "DISPONIBLE", nota(datos, "Contá dónde apareció."));
    return "Anotado: volvió a estar disponible.";
  });
}

export async function darPorPerdido(id: number, p: Pieza, _p: Previo, datos: FormData): Promise<Resultado> {
  const quien = await exigirAdministrador();
  return ejecutar(async () => {
    await uso.resolverFaltante(quien, idValido.parse(id), pieza.parse(p), "BAJA", nota(datos));
    return "Se dio de baja.";
  });
}

export async function cerrarEvento(id: number, _p: Previo, datos: FormData): Promise<Resultado> {
  const quien = await exigirAdministrador();
  return ejecutar(async () => {
    await uso.cerrarEvento(quien, idValido.parse(id), nota(datos));
    return "Evento cerrado.";
  });
}

export async function reabrirEvento(id: number, _p: Previo, datos: FormData): Promise<Resultado> {
  const quien = await exigirAdministrador();
  return ejecutar(async () => {
    await uso.reabrirEvento(quien, idValido.parse(id), nota(datos));
    return "Evento reabierto.";
  });
}
