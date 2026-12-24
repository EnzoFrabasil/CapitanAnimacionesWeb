import { beforeAll, describe, expect, it, vi } from "vitest";

// El recorrido de un evento, usando las mismas funciones que las pantallas.
// Va contra la base de prueba (ver base.test.ts).
const url = process.env.DATABASE_URL_PRUEBAS;
vi.mock("server-only", () => ({}));

describe.skipIf(!url)("recorrido de un evento", async () => {
  if (!url) return;
  process.env.DATABASE_URL = url;
  const { stock, identidad } = await import("@/lib/base");
  const uso = await import("@/aplicacion/evento");
  const deposito = await import("@/aplicacion/deposito");
  const control = await import("@/modulos/control");
  const { pendientesDe } = await import("@/modulos/movimientos");
  type Usuario = Parameters<typeof uso.crearEvento>[0];

  let ana: Usuario;
  let beto: Usuario;
  let suelto: number;
  let caja: number;
  let pieza: number;
  const resultado = async (nombre: string) => (await stock.resultado.findUniqueOrThrow({ where: { nombre } })).id;
  const dia = (d: number, h: number) => new Date(Date.UTC(2028, 4, d, h + 3));
  const evento = async (d: number, desde: number, hasta: number) =>
    (await uso.crearEvento(ana, { nombre: `Evento ${d} ${desde}`, inicio: dia(d, desde), fin: dia(d, hasta), cliente: null, direccion: null })).id;
  const estado = async (id: number) => (await stock.eventoStock.findUniqueOrThrow({ where: { id } })).estado;
  const p = (productoId: number, cantidad = 1, contenedorId: number | null = null) => ({ productoId, contenedorId, cantidad });

  beforeAll(async () => {
    const rol = await identidad.rol.findFirstOrThrow({ where: { esTotal: true } });
    const crear = async (nombre: string): Promise<Usuario> => {
      const u = await identidad.usuario.create({ data: { nombre, email: `${nombre}@recorrido.test`, passwordHash: "x", rolId: rol.id } });
      return { id: u.id, email: u.email, nombre, permisos: ["ADMINISTRAR"] };
    };
    [ana, beto] = [await crear("ana"), await crear("beto")];
    const alta = (nombre: string, n: number) => deposito.darDeAlta(ana, { nombre, descripcion: null, categoria: "Prueba", consumible: false }, n);
    suelto = await alta("Prueba suelto", 3);
    caja = await alta("Prueba caja", 1);
    await deposito.agregarPieza(ana, caja, "Prueba pieza", 2, "nuevo");
    pieza = (await stock.producto.findUniqueOrThrow({ where: { nombre: "Prueba pieza" } })).id;
  });

  it("sale, vuelve completo y se cierra solo", async () => {
    const id = await evento(1, 10, 14);
    await uso.reservar(ana, id, [p(suelto, 2), p(caja)]);
    await uso.confirmarSalida(ana, id, [p(suelto, 2), p(caja)]);
    expect(await pendientesDe(stock, id)).toHaveLength(3);
    const ok = await resultado("Devuelto");
    const linea = (x: ReturnType<typeof p>) => ({ ...x, resultado: ok, nota: null });
    await uso.registrarVuelta(ana, id, [linea(p(suelto, 2)), linea(p(caja))]);
    expect(await estado(id)).toBe("EN_CURSO");
    await uso.registrarVuelta(beto, id, [linea(p(pieza, 2, caja))]);
    expect(await estado(id)).toBe("CERRADO");
  });

  it("dos personas reservan lo último a la vez: gana una sola", async () => {
    const [a, b] = [await evento(2, 10, 14), await evento(2, 12, 16)];
    const r = await Promise.allSettled([uso.reservar(ana, a, [p(caja)]), uso.reservar(beto, b, [p(caja)])]);
    expect(r.map((x) => x.status).sort()).toEqual(["fulfilled", "rejected"]);
  });

  it("si se llevan aparte algo de una caja, la caja sale sin eso", async () => {
    const id = await evento(3, 10, 14);
    await uso.confirmarSalida(ana, id, [p(caja), p(pieza, 1, caja)]);
    const afuera = await pendientesDe(stock, id);
    expect(afuera.find((x) => x.productoId === pieza)?.cantidad).toBe(2);
    const ok = await resultado("Devuelto");
    await uso.registrarVuelta(ana, id, afuera.map((x) => ({ ...p(x.productoId, x.cantidad, x.contenedorId), resultado: ok, nota: null })));
  });

  it("un reclamo deja el faltante, no lo puede decidir quien reclama, y lo cierra un administrador", async () => {
    const id = await evento(4, 10, 14);
    await uso.confirmarSalida(ana, id, [p(suelto, 1)]);
    await uso.registrarVuelta(ana, id, [{ ...p(suelto), resultado: "reclamo", nota: "No lo llevamos" }]);
    expect(await estado(id)).toBe("CON_PENDIENTES");
    const reclamo = await stock.reclamo.findFirstOrThrow({ where: { usuarioId: ana.id } });
    await expect(control.resolverReclamo(ana, reclamo.id, true, "x")).rejects.toThrow("reclamo tuyo");
    await expect(uso.resolverFaltante(beto, id, p(suelto), "DISPONIBLE", "x")).rejects.toThrow("Hay un reclamo");
    await expect(uso.cerrarEvento(beto, id, "x")).rejects.toThrow("sin resolver");
    await control.resolverReclamo(beto, reclamo.id, true, "Estaba en el estante");
    await uso.cerrarEvento(beto, id, "Error de carga");
    expect(await estado(id)).toBe("CERRADO");
  });

  it("si algo falla no queda nada a medias, ni en el registro", async () => {
    const id = await evento(5, 10, 14);
    const antes = await identidad.registro.count();
    await expect(uso.confirmarSalida(ana, id, [p(suelto, 1), p(caja, 9)])).rejects.toThrow();
    expect(await estado(id)).toBe("PLANIFICADO");
    expect(await identidad.registro.count()).toBe(antes);
  });

  it("lo mojado no se puede llevar hasta que alguien lo da por limpio, y si apareció roto queda fuera de uso", async () => {
    const id = await evento(6, 10, 14);
    await uso.confirmarSalida(ana, id, [p(suelto, 3)]);
    await uso.registrarVuelta(ana, id, [{ ...p(suelto, 3), resultado: await resultado("Volvió mojado o sucio"), nota: null }]);
    const otro = await evento(7, 10, 14);
    await expect(uso.confirmarSalida(ana, otro, [p(suelto, 1)])).rejects.toThrow("no está en el depósito");
    await deposito.recuperar(beto, p(suelto, 2), "POR_LIMPIAR", "DISPONIBLE", null);
    await deposito.recuperar(beto, p(suelto, 1), "POR_LIMPIAR", "FUERA_DE_USO", "Tiene un tajo");
    await expect(deposito.recuperar(beto, p(suelto, 1), "POR_LIMPIAR", "DISPONIBLE", null)).rejects.toThrow("STOCK_INSUFICIENTE");
    await uso.confirmarSalida(ana, otro, [p(suelto, 2)]);
    expect(await identidad.registro.count({ where: { usuarioId: beto.id, accion: { startsWith: "stock.limpieza." } } })).toBe(2);
  });

  it("una pieza sacada de la caja queda suelta", async () => {
    await deposito.sacarPieza(ana, caja, pieza);
    const [fila] = await stock.$queryRaw<{ cantidad: number }[]>`
      SELECT "cantidad" FROM "stock"."Existencia" WHERE "productoId" = ${pieza} AND "contenedorId" IS NULL AND "ubicacion" = 'DISPONIBLE'`;
    expect(fila.cantidad).toBe(2);
  });
});
