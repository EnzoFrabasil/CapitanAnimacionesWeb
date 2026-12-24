import { expect, it } from "vitest";
import { armar, sumar } from "./composite";

const filas = [
  { productoId: 1, contenedorId: null, cantidad: 1 },
  { productoId: 2, contenedorId: 1, cantidad: 2 },
  { productoId: 3, contenedorId: 1, cantidad: 1 },
  { productoId: 4, contenedorId: 3, cantidad: 5 },
  { productoId: 2, contenedorId: null, cantidad: 7 },
];

it("un producto simple y una caja se piden igual", () => {
  expect(armar(2, null, filas).piezas(3)).toEqual([{ productoId: 2, contenedorId: null, cantidad: 3 }]);
  expect(armar(1, null, filas).piezas(1)).toEqual([
    { productoId: 1, contenedorId: null, cantidad: 1 },
    { productoId: 2, contenedorId: 1, cantidad: 2 },
    { productoId: 3, contenedorId: 1, cantidad: 1 },
    { productoId: 4, contenedorId: 3, cantidad: 5 },
  ]);
});

it("junta las repetidas sin mezclar lo suelto con lo de una caja", () => {
  expect(sumar([filas[1], filas[4], filas[1]]).map((p) => p.cantidad)).toEqual([4, 7]);
});
