import { beforeAll, describe, expect, it, vi } from "vitest";
import { ROLES_DE_STOCK } from "@/modulos/identidad/roles";

// Va contra la base de prueba (ver base.test.ts).
const url = process.env.DATABASE_URL_PRUEBAS;
vi.mock("server-only", () => ({}));

describe.skipIf(!url)("empleados", async () => {
  if (!url) return;
  process.env.DATABASE_URL = url;
  const { identidad } = await import("@/lib/base");
  const empleados = await import("@/modulos/identidad/empleados");
  const { verificarPassword } = await import("@/modulos/identidad/claves");
  let jefa: Parameters<typeof empleados.darDeAlta>[0];
  const buscar = (email: string) => identidad.usuario.findUniqueOrThrow({ where: { email }, include: { rol: true, sesiones: true } });

  beforeAll(async () => {
    for (const { clave, nombre } of ROLES_DE_STOCK) await identidad.rol.upsert({ where: { clave }, create: { clave, nombre }, update: {} });
    const total = await identidad.rol.findFirstOrThrow({ where: { esTotal: true } });
    const u = await identidad.usuario.create({ data: { nombre: "Jefa", email: "jefa@empleados.test", passwordHash: "x", rolId: total.id } });
    jefa = { id: u.id, email: u.email, nombre: u.nombre, permisos: ["ADMINISTRAR"] };
  });

  it("da de alta con una contraseña que hay que cambiar, y no la deja en el registro", async () => {
    const password = await empleados.darDeAlta(jefa, { nombre: "Lola", email: "lola@empleados.test", rol: "stock-limpieza" });
    const lola = await buscar("lola@empleados.test");
    expect(await verificarPassword(password, lola.passwordHash)).toBe(true);
    expect(lola.debeCambiarPassword).toBe(true);
    const hechos = await identidad.registro.findMany({ where: { usuarioId: jefa.id } });
    expect(hechos).toHaveLength(1);
    expect(JSON.stringify(hechos)).not.toContain(password);
    await expect(empleados.darDeAlta(jefa, { nombre: "Otra", email: "lola@empleados.test", rol: "empleado" })).rejects.toThrow("Ya hay un usuario");
  });

  it("no da roles de administrador ni toca usuarios que no son de stock", async () => {
    for (const rol of ["total", "administrador", "inscripciones", ""]) {
      await expect(empleados.darDeAlta(jefa, { nombre: "X", email: "x@empleados.test", rol })).rejects.toThrow("Elegí qué puede hacer");
      await expect(empleados.editar(jefa, (await buscar("lola@empleados.test")).id, { nombre: "Lola", rol })).rejects.toThrow("Elegí qué puede hacer");
    }
    await expect(empleados.generarPassword(jefa, jefa.id)).rejects.toThrow("no se maneja desde acá");
    await expect(empleados.cambiarAcceso(jefa, jefa.id, false)).rejects.toThrow("no se maneja desde acá");
  });

  it("al quitar el acceso cierra las sesiones abiertas", async () => {
    const lola = await buscar("lola@empleados.test");
    await identidad.sesion.create({ data: { tokenHash: "prueba", usuarioId: lola.id, vence: new Date(Date.now() + 1e6) } });
    await empleados.cambiarAcceso(jefa, lola.id, false);
    const despues = await buscar("lola@empleados.test");
    expect([despues.activo, despues.sesiones.length]).toEqual([false, 0]);
  });
});
