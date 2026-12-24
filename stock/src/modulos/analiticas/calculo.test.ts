import { expect, it } from "vitest";
import { diasAlLimite, eventosConSalida, gastado, problemas, usos, type Hecho } from "./calculo";

const evento = (id: number, dia: number, desde: number, hasta: number) => ({ id, inicio: new Date(Date.UTC(2027, 0, dia, desde + 3)), fin: new Date(Date.UTC(2027, 0, dia, hasta + 3)) });
const sale = (e: Hecho["evento"], productoId: number, cantidad = 1, contenedorId: number | null = null): Hecho => ({ productoId, contenedorId, cantidad, desde: "DISPONIBLE", hacia: "EN_EVENTO", tipo: "SALIDA", evento: e });
const [a, b, c] = [evento(1, 9, 10, 13), evento(2, 9, 16, 20), evento(3, 10, 10, 13)];

it("cuenta eventos y no salidas: dos salidas al mismo evento son una", () => {
  expect(usos([sale(a, 7, 2), sale(a, 7), sale(c, 7)])).toEqual([{ productoId: 7, contenedorId: null, eventos: 2, unidades: 4 }]);
});

it("un reclamo aceptado no cuenta como uso ni como faltante; uno rechazado es una pérdida", () => {
  const falta = (e: Hecho["evento"], productoId: number): Hecho => ({ ...sale(e, productoId), desde: "EN_EVENTO", hacia: "FALTANTE", tipo: "DEVOLUCION" });
  const aceptado: Hecho[] = [sale(a, 7), falta(a, 7), { ...sale(a, 7), desde: "FALTANTE", hacia: "DISPONIBLE", tipo: "CORRECCION" }];
  expect([usos(aceptado), problemas(aceptado), eventosConSalida(aceptado)]).toEqual([[], [], 0]);
  const rechazado: Hecho[] = [sale(a, 8), falta(a, 8), { ...sale(a, 8), desde: "FALTANTE", hacia: "BAJA", tipo: "RESOLUCION" }];
  expect(problemas(rechazado)).toEqual([{ productoId: 8, noAparecio: 1, perdido: 1, roto: 0 }]);
});

it("un día al límite es cuando varios eventos usan todo lo que hay", () => {
  const hechos = [sale(a, 7), sale(b, 7), sale(c, 7), sale(a, 9, 2), sale(b, 9, 2)];
  expect(diasAlLimite(hechos, (id) => (id === 7 ? 1 : 6))).toEqual(new Map([[7, 1]]));
});

it("suma lo que se gastó en eventos, no las bajas del depósito", () => {
  const baja = { ...sale(a, 5, 3), hacia: "BAJA" as const, tipo: "DEVOLUCION" as const };
  expect(gastado([{ ...baja, desde: "EN_EVENTO" }, { ...baja, tipo: "AJUSTE", evento: null }])).toEqual(new Map([[5, 3]]));
});
