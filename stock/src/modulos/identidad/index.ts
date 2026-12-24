import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { PermisoStock } from "@/generated/prisma/enums";
import { identidad, stock } from "@/lib/base";
import { ipDeRequest } from "@/lib/rate-limit";
import { hashearPassword, hashParaEmailInexistente, hashToken, nuevoToken, pareceToken, problemaPassword, verificarPassword } from "./claves";
import { COOKIE_SESION, DURACION_SESION_SEGUNDOS } from "./cookie";

// Mismos usuarios, contraseñas y sesiones que el panel de la web. Acá se entra;
// los empleados se manejan en ./empleados.

export interface UsuarioStock {
  id: number;
  email: string;
  nombre: string;
  permisos: readonly PermisoStock[];
}

/** ADMINISTRAR incluye todo lo demás. */
export const puede = (usuario: Pick<UsuarioStock, "permisos">, permiso: PermisoStock) =>
  usuario.permisos.includes("ADMINISTRAR") || usuario.permisos.includes(permiso);

interface Sesion extends UsuarioStock {
  debeCambiarPassword: boolean;
}

export const sesionActual = cache(async (): Promise<Sesion | null> => {
  const token = (await cookies()).get(COOKIE_SESION)?.value;
  if (!pareceToken(token)) return null;
  const sesion = await identidad.sesion.findUnique({ where: { tokenHash: hashToken(token) }, include: { usuario: { include: { rol: true } } } });
  if (!sesion || sesion.vence <= new Date() || !sesion.usuario.activo) return null;
  const { id, email, nombre, debeCambiarPassword, rol } = sesion.usuario;
  const permisos: PermisoStock[] = rol.esTotal ? ["ADMINISTRAR"] : ((await stock.accesoRol.findUnique({ where: { rolId: rol.id } }))?.permisos ?? []);
  return { id, email, nombre, debeCambiarPassword, permisos };
});

/** Exige una sesión con acceso a stock. Cada página y acción la vuelve a pedir. */
export async function exigirUsuario(): Promise<UsuarioStock> {
  const s = await sesionActual();
  if (!s) redirect("/ingresar");
  if (s.debeCambiarPassword) redirect("/cuenta");
  if (s.permisos.length === 0) redirect("/sin-acceso");
  return { id: s.id, email: s.email, nombre: s.nombre, permisos: s.permisos };
}

export async function exigirAdministrador(): Promise<UsuarioStock> {
  const usuario = await exigirUsuario();
  if (!puede(usuario, "ADMINISTRAR")) redirect("/");
  return usuario;
}

/** Eventos y productos. Quien solo limpia va a su pantalla. */
export async function exigirEventos(): Promise<UsuarioStock> {
  const usuario = await exigirUsuario();
  if (!puede(usuario, "EVENTOS")) redirect("/limpieza");
  return usuario;
}

export async function exigirLimpieza(): Promise<UsuarioStock> {
  const usuario = await exigirUsuario();
  if (!puede(usuario, "LIMPIEZA")) redirect("/");
  return usuario;
}

const anotar = async (accion: string, entidadId: string | number, usuario: { id: number; email: string } | null, detalle?: Record<string, string>) =>
  identidad.registro.create({
    data: { accion, entidad: "usuario", entidadId: String(entidadId), usuarioId: usuario?.id, usuarioEmail: usuario?.email, detalle: { desde: "stock", ...detalle }, ip: ipDeRequest(await headers()) },
  });

const VENTANA_MS = 15 * 60 * 1000;
const MAXIMO_FALLIDOS_POR_EMAIL = 8;

/** Devuelve el error, o null si entró. */
export async function entrar(email: string, password: string): Promise<string | null> {
  // Se cuentan los intentos de la web y de stock juntos.
  const fallidos = await identidad.registro.count({ where: { accion: "login.fallido", entidadId: email, fecha: { gte: new Date(Date.now() - VENTANA_MS) } } });
  if (fallidos >= MAXIMO_FALLIDOS_POR_EMAIL) return "Demasiados intentos con ese email. Esperá 15 minutos y probá de nuevo.";

  const usuario = await identidad.usuario.findUnique({ where: { email } });
  // Se verifica igual cuando el email no existe, para que tarde lo mismo.
  const correcta = await verificarPassword(password, usuario?.passwordHash ?? (await hashParaEmailInexistente()));
  if (!usuario || !correcta || !usuario.activo) {
    await anotar("login.fallido", email, null);
    return "Email o contraseña incorrectos.";
  }
  const { token, hash } = nuevoToken();
  await identidad.sesion.create({ data: { tokenHash: hash, usuarioId: usuario.id, vence: new Date(Date.now() + DURACION_SESION_SEGUNDOS * 1000) } });
  await identidad.usuario.update({ where: { id: usuario.id }, data: { ultimoIngreso: new Date() } });
  await anotar("login.ok", usuario.id, usuario);
  (await cookies()).set(COOKIE_SESION, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: DURACION_SESION_SEGUNDOS });
  return null;
}

export async function salir(): Promise<void> {
  const almacen = await cookies();
  const token = almacen.get(COOKIE_SESION)?.value;
  const usuario = await sesionActual();
  if (usuario) await anotar("logout", usuario.id, usuario);
  if (pareceToken(token)) await identidad.sesion.deleteMany({ where: { tokenHash: hashToken(token) } });
  almacen.delete(COOKIE_SESION);
}

/** Devuelve el error, o null si se cambió. Cierra las demás sesiones de la persona. */
export async function cambiarPassword(actual: string, nueva: string): Promise<string | null> {
  const sesion = await sesionActual();
  if (!sesion) return "Tu sesión venció. Entrá de nuevo.";
  const usuario = await identidad.usuario.findUniqueOrThrow({ where: { id: sesion.id } });
  if (!(await verificarPassword(actual, usuario.passwordHash))) return "La contraseña actual no es correcta.";
  if (actual === nueva) return "Elegí una contraseña distinta de la actual.";
  const problema = problemaPassword(nueva, usuario.email);
  if (problema) return problema;
  await identidad.usuario.update({ where: { id: usuario.id }, data: { passwordHash: await hashearPassword(nueva), debeCambiarPassword: false } });
  const token = (await cookies()).get(COOKIE_SESION)?.value ?? "";
  await identidad.sesion.deleteMany({ where: { usuarioId: usuario.id, NOT: { tokenHash: hashToken(token) } } });
  await anotar("usuario.password", usuario.id, usuario, { usuario: usuario.email });
  return null;
}
