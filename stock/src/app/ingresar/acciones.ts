"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { Resultado } from "@/lib/accion";
import { crearRateLimit, ipDeRequest } from "@/lib/rate-limit";
import { cambiarPassword, entrar, salir } from "@/modulos/identidad";

const permitirIntento = crearRateLimit({ maximo: 15, ventanaMs: 15 * 60 * 1000 });

export async function ingresar(_previo: Resultado | null, datos: FormData): Promise<Resultado> {
  if (!permitirIntento(ipDeRequest(await headers()))) return { ok: false, error: "Demasiados intentos. Esperá unos minutos y probá de nuevo." };
  const email = String(datos.get("email") ?? "").trim().toLowerCase();
  const password = String(datos.get("password") ?? "");
  const error = email && password ? await entrar(email, password) : "Completá el email y la contraseña.";
  if (error) return { ok: false, error };
  redirect("/");
}

export async function cerrarSesion() {
  await salir();
  redirect("/ingresar");
}

export async function guardarPassword(_previo: Resultado | null, datos: FormData): Promise<Resultado> {
  const nueva = String(datos.get("nueva") ?? "");
  if (nueva !== String(datos.get("repetida") ?? "")) return { ok: false, error: "Las contraseñas nuevas no coinciden." };
  const error = await cambiarPassword(String(datos.get("actual") ?? ""), nueva);
  if (error) return { ok: false, error };
  redirect("/");
}
