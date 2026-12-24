import { beforeAll, describe, expect, it } from "vitest";
import { conectar } from "@/lib/base";
import { cargarInventario } from "../prisma/cargarInventario";

// Reglas que cuida la base. Necesita una base de prueba vacía, ya migrada:
//   DATABASE_URL_PRUEBAS="postgresql://..." npm test
// Nunca apuntarla a la base real: el historial no se puede borrar.
const url = process.env.DATABASE_URL_PRUEBAS;

describe.skipIf(!url)("reglas de la base", () => {
  const { stock, identidad } = conectar(url);
  let juan: { id: number; email: string };
  let pedro: { id: number; email: string };
  let id: (nombre: string) => number;

  const evento = (nombre: string) =>
    stock.eventoStock.create({
      data: { nombre, inicio: new Date("2027-01-09T13:00Z"), fin: new Date("2027-01-09T17:00Z"), creadoPorId: juan.id },
    });
  const salida = (eventoId: number, productoId: number, cantidad: number, extra: { contenedorId?: number; tarde?: boolean } = {}) =>
    stock.operacion.create({
      data: {
        tipo: "SALIDA",
        eventoId,
        usuarioId: juan.id,
        declaradaTarde: extra.tarde,
        motivo: extra.tarde ? "Nos olvidamos de anotarlo" : undefined,
        movimientos: { create: { productoId, contenedorId: extra.contenedorId, cantidad, desde: "DISPONIBLE", hacia: "EN_EVENTO" } },
      },
      include: { movimientos: true },
    });
  const cantidad = async (productoId: number, ubicacion: string, contenedorId: number | null = null) => {
    const [fila] = await stock.$queryRaw<{ cantidad: number }[]>`
      SELECT "cantidad" FROM "stock"."Existencia"
      WHERE "productoId" = ${productoId} AND "ubicacion"::text = ${ubicacion} AND "contenedorId" IS NOT DISTINCT FROM ${contenedorId}::int`;
    return fila?.cantidad ?? 0;
  };

  beforeAll(async () => {
    const rol = await identidad.rol.findFirstOrThrow({ where: { esTotal: true } });
    const crear = (nombre: string) =>
      identidad.usuario.create({ data: { nombre, email: `${nombre}@prueba.test`, passwordHash: "x", rolId: rol.id } });
    juan = await crear("juan");
    pedro = await crear("pedro");
    await cargarInventario(stock, juan);
    const productos = new Map((await stock.producto.findMany()).map((p) => [p.nombre, p.id]));
    id = (nombre) => productos.get(nombre)!;
  });

  it("no carga el inventario dos veces y deja registrado quién lo cargó", async () => {
    await expect(cargarInventario(stock, juan)).rejects.toThrow("Ya hay productos");
    expect(await identidad.registro.count({ where: { accion: "stock.inventario.cargar", usuarioId: juan.id } })).toBe(1);
  });

  it("guarda y lee la hora correcta", async () => {
    const op = await stock.operacion.create({ data: { tipo: "AJUSTE", usuarioId: juan.id } });
    const { fecha } = await identidad.registro.findFirstOrThrow({ where: { accion: "stock.inventario.cargar" } });
    for (const hora of [op.cargadaEn, fecha]) expect(Math.abs(Date.now() - hora.getTime())).toBeLessThan(60_000);
  });

  it("cuenta aparte lo suelto y lo que está en cada caja", async () => {
    expect(await cantidad(id("Alargue 20 m"), "DISPONIBLE")).toBe(6);
    for (const caja of ["Caja de herramientas mediana", "Caja de herramientas chica roja"]) {
      expect(await cantidad(id("Buscapolo"), "DISPONIBLE", id(caja))).toBe(1);
    }
  });

  it("no deja llevar más de lo que hay", async () => {
    const e = await evento("Más de lo que hay");
    await expect(salida(e.id, id("Alargue 10 m"), 5)).rejects.toThrow("STOCK_INSUFICIENTE");
    expect(await stock.operacion.count({ where: { eventoId: e.id } })).toBe(0);
  });

  it("si dos se llevan lo último a la vez, gana uno solo", async () => {
    const [a, b] = [await evento("A"), await evento("B")];
    const r = await Promise.allSettled([salida(a.id, id("Inflable cocodrilo"), 1), salida(b.id, id("Inflable cocodrilo"), 1)]);
    expect(r.map((x) => x.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(await cantidad(id("Inflable cocodrilo"), "DISPONIBLE")).toBe(0);
  });

  it("no deja devolver en un evento lo que salió en otro", async () => {
    const [a, b] = [await evento("Con martillo"), await evento("Sin martillo")];
    await salida(a.id, id("Martillo"), 1);
    const devolver = (eventoId: number) =>
      stock.operacion.create({
        data: {
          tipo: "DEVOLUCION",
          eventoId,
          usuarioId: pedro.id,
          movimientos: { create: { productoId: id("Martillo"), cantidad: 1, desde: "EN_EVENTO", hacia: "DISPONIBLE" } },
        },
      });
    await expect(devolver(b.id)).rejects.toThrow("STOCK_INSUFICIENTE");
    await devolver(a.id);
    expect(await cantidad(id("Martillo"), "DISPONIBLE")).toBe(3);
  });

  it("lo que no aparece queda pendiente en el evento", async () => {
    const e = await evento("Espuma");
    const tupper = id("Tupper cañón de espuma");
    await salida(e.id, id("Llave 11"), 1, { contenedorId: tupper });
    await stock.operacion.create({
      data: {
        tipo: "DEVOLUCION",
        eventoId: e.id,
        usuarioId: juan.id,
        movimientos: { create: { productoId: id("Llave 11"), contenedorId: tupper, cantidad: 1, desde: "EN_EVENTO", hacia: "FALTANTE" } },
      },
    });
    const pendientes = await stock.$queryRaw`SELECT "productoId", "ubicacion"::text, "cantidad" FROM "stock"."PendienteEvento" WHERE "eventoId" = ${e.id}`;
    expect(pendientes).toEqual([{ productoId: id("Llave 11"), ubicacion: "FALTANTE", cantidad: 1 }]);
  });

  it("deja declarar tarde lo que ya se llevaron, solo con motivo", async () => {
    const e = await evento("Tarde");
    await salida(e.id, id("Motor azul"), 2, { tarde: true });
    expect(await cantidad(id("Motor azul"), "DISPONIBLE")).toBe(-1);
    await expect(stock.operacion.create({ data: { tipo: "SALIDA", eventoId: e.id, usuarioId: juan.id, declaradaTarde: true } })).rejects.toThrow();
  });

  it("no deja editar ni borrar el historial, y la hora la pone la base", async () => {
    const e = await evento("Historial");
    const op = await salida(e.id, id("Motor celeste"), 1);
    const movimiento = op.movimientos[0].id;
    await expect(stock.movimiento.update({ where: { id: movimiento }, data: { cantidad: 9 } })).rejects.toThrow("STOCK_SOLO_AGREGAR");
    await expect(stock.movimiento.delete({ where: { id: movimiento } })).rejects.toThrow("STOCK_SOLO_AGREGAR");
    await expect(stock.operacion.update({ where: { id: op.id }, data: { usuarioId: pedro.id } })).rejects.toThrow("STOCK_SOLO_AGREGAR");
    await expect(identidad.usuario.delete({ where: { id: juan.id } })).rejects.toThrow();
    const falsa = await stock.operacion.create({ data: { tipo: "AJUSTE", usuarioId: juan.id, cargadaEn: new Date("2020-01-01") } });
    expect((await stock.operacion.findUniqueOrThrow({ where: { id: falsa.id } })).cargadaEn.getFullYear()).toBeGreaterThan(2020);
  });

  it("verifica otra persona, nunca la misma", async () => {
    const op = await salida((await evento("Verificar")).id, id("Zorrita verde"), 1);
    await expect(stock.verificacion.create({ data: { operacionId: op.id, usuarioId: juan.id, coincide: true } })).rejects.toThrow("STOCK_MISMA_PERSONA");
    await stock.verificacion.create({ data: { operacionId: op.id, usuarioId: pedro.id, coincide: true } });
  });

  it("un reclamo se decide una sola vez y no se reescribe", async () => {
    const op = await salida((await evento("Reclamo")).id, id("Inflable nube"), 1);
    const r = await stock.reclamo.create({ data: { movimientoId: op.movimientos[0].id, usuarioId: juan.id, cantidad: 1, motivo: "No lo llevamos", estado: "ACEPTADO" } });
    expect((await stock.reclamo.findUniqueOrThrow({ where: { id: r.id } })).estado).toBe("PENDIENTE");
    await expect(stock.reclamo.update({ where: { id: r.id }, data: { motivo: "Otra cosa" } })).rejects.toThrow("STOCK_SOLO_AGREGAR");
    const decidir = (estado: "ACEPTADO" | "RECHAZADO") =>
      stock.reclamo.update({ where: { id: r.id }, data: { estado, resueltoPorId: pedro.id, decision: "No está en el depósito" } });
    await decidir("RECHAZADO");
    await expect(decidir("ACEPTADO")).rejects.toThrow("STOCK_RECLAMO_RESUELTO");
  });

  it("no deja que dos cajas se contengan entre sí", async () => {
    const [a, b, c] = ["Tupper electricidad", "Tupper motores chiquitos", "Tupper toro mecánico"].map(id);
    await stock.composicion.createMany({ data: [{ contenedorId: a, contenidoId: b, cantidad: 1 }, { contenedorId: b, contenidoId: c, cantidad: 1 }] });
    await expect(stock.composicion.create({ data: { contenedorId: c, contenidoId: a, cantidad: 1 } })).rejects.toThrow("STOCK_CIRCULO");
  });
});
