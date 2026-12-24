import "server-only";
import type { Prisma } from "@/generated/identidad/client";
import { identidad } from "@/lib/base";
import { ErrorDeNegocio } from "@/lib/errores";
import { hashearPassword, passwordAleatoria } from "./claves";
import type { UsuarioStock } from "./index";
import { ROLES_DE_STOCK } from "./roles";

// Alta y manejo de empleados. Solo alcanza a los usuarios con un rol de stock:
// los administradores y los demás roles se siguen manejando desde el panel de la web.

const CLAVES: string[] = ROLES_DE_STOCK.map((r) => r.clave);
type TxIdentidad = Prisma.TransactionClient;

export const empleados = () =>
  identidad.usuario.findMany({
    where: { rol: { clave: { in: CLAVES }, esTotal: false } },
    select: { id: true, nombre: true, email: true, activo: true, ultimoIngreso: true, debeCambiarPassword: true, rol: { select: { clave: true, nombre: true } } },
    orderBy: [{ activo: "desc" }, { nombre: "asc" }],
  });

async function rolDeStock(tx: TxIdentidad, clave: string) {
  const rol = CLAVES.includes(clave) ? await tx.rol.findUnique({ where: { clave } }) : null;
  if (!rol || rol.esTotal) throw new ErrorDeNegocio("Elegí qué puede hacer.");
  return rol;
}

async function tomar(tx: TxIdentidad, id: number) {
  const usuario = await tx.usuario.findUnique({ where: { id }, include: { rol: true } });
  if (!usuario || !CLAVES.includes(usuario.rol.clave) || usuario.rol.esTotal) throw new ErrorDeNegocio("Ese usuario no se maneja desde acá.");
  return usuario;
}

const anotar = (tx: TxIdentidad, quien: UsuarioStock, accion: string, id: number, detalle: Prisma.InputJsonObject) =>
  tx.registro.create({ data: { accion: `stock.empleado.${accion}`, entidad: "usuario", entidadId: String(id), usuarioId: quien.id, usuarioEmail: quien.email, detalle } });

/** Devuelve la contraseña generada: se muestra una sola vez y la persona la cambia al entrar. */
export async function darDeAlta(quien: UsuarioStock, datos: { nombre: string; email: string; rol: string }): Promise<string> {
  const password = passwordAleatoria();
  const passwordHash = await hashearPassword(password);
  await identidad.$transaction(async (tx) => {
    const rol = await rolDeStock(tx, datos.rol);
    if (await tx.usuario.findUnique({ where: { email: datos.email } })) throw new ErrorDeNegocio("Ya hay un usuario con ese email.");
    const usuario = await tx.usuario.create({ data: { nombre: datos.nombre, email: datos.email, passwordHash, rolId: rol.id, debeCambiarPassword: true } });
    await anotar(tx, quien, "crear", usuario.id, { nombre: datos.nombre, email: datos.email, rol: rol.nombre });
  });
  return password;
}

export const editar = (quien: UsuarioStock, id: number, datos: { nombre: string; rol: string }) =>
  identidad.$transaction(async (tx) => {
    const antes = await tomar(tx, id);
    const rol = await rolDeStock(tx, datos.rol);
    if (antes.nombre === datos.nombre && antes.rolId === rol.id) return;
    await tx.usuario.update({ where: { id }, data: { nombre: datos.nombre, rolId: rol.id } });
    await anotar(tx, quien, "editar", id, {
      empleado: antes.nombre,
      cambios: {
        ...(antes.nombre !== datos.nombre ? { nombre: { antes: antes.nombre, despues: datos.nombre } } : {}),
        ...(antes.rolId !== rol.id ? { rol: { antes: antes.rol.nombre, despues: rol.nombre } } : {}),
      },
    });
  });

/** Sin acceso no se borra: su historial sigue a su nombre. Se le cierran las sesiones al instante. */
export const cambiarAcceso = (quien: UsuarioStock, id: number, activo: boolean) =>
  identidad.$transaction(async (tx) => {
    const usuario = await tomar(tx, id);
    await tx.usuario.update({ where: { id }, data: { activo } });
    if (!activo) await tx.sesion.deleteMany({ where: { usuarioId: id } });
    await anotar(tx, quien, activo ? "activar" : "desactivar", id, { empleado: usuario.nombre });
  });

export async function generarPassword(quien: UsuarioStock, id: number): Promise<string> {
  const password = passwordAleatoria();
  const passwordHash = await hashearPassword(password);
  await identidad.$transaction(async (tx) => {
    const usuario = await tomar(tx, id);
    await tx.usuario.update({ where: { id }, data: { passwordHash, debeCambiarPassword: true } });
    await tx.sesion.deleteMany({ where: { usuarioId: id } });
    await anotar(tx, quien, "password", id, { empleado: usuario.nombre });
  });
  return password;
}
