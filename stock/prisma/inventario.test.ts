import { describe, expect, it } from "vitest";
import { INVENTARIO, SUGERENCIAS } from "./inventario";

const articulo = (nombre: string) => INVENTARIO.find((a) => a.nombre === nombre);

describe("inventario inicial", () => {
  it("no repite artículos, ni piezas dentro de una misma caja", () => {
    for (const lista of [INVENTARIO, ...INVENTARIO.map((a) => a.contenido ?? [])]) {
      const nombres = lista.map((p) => p.nombre);
      expect(new Set(nombres).size).toBe(nombres.length);
    }
  });

  it("usa cantidades enteras y positivas", () => {
    for (const p of INVENTARIO.flatMap((a) => [a, ...(a.contenido ?? [])])) expect(Number.isInteger(p.cantidad) && p.cantidad > 0).toBe(true);
  });

  it("un producto repetido en dos cajas tiene los mismos datos", () => {
    const vistos = new Map<string, string>();
    for (const { nombre, categoria, consumible } of INVENTARIO.flatMap((a) => [a, ...(a.contenido ?? [])])) {
      const datos = `${categoria}|${consumible ?? false}`;
      expect(vistos.get(nombre) ?? datos, nombre).toBe(datos);
      vistos.set(nombre, datos);
    }
  });

  it("las sugerencias apuntan a artículos que existen", () => {
    for (const nombre of SUGERENCIAS.flat()) expect(articulo(nombre), nombre).toBeDefined();
  });

  it("el tupper del cañón de espuma tiene 11 productos y 12 unidades", () => {
    const contenido = articulo("Tupper cañón de espuma")!.contenido!;
    expect(contenido).toHaveLength(11);
    expect(contenido.reduce((suma, p) => suma + p.cantidad, 0)).toBe(12);
  });
});
