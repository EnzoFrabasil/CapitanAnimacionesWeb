import { expect, it } from "vitest";
import { siguiente } from "./estados";

it("cada etapa permite solo lo suyo", () => {
  expect(siguiente("PLANIFICADO", "confirmarSalida")).toBe("EN_CURSO");
  expect(siguiente("CERRADO", "reabrir")).toBe("CON_PENDIENTES");
  for (const [estado, accion] of [["EN_CURSO", "cancelar"], ["CERRADO", "sumarSalida"], ["CANCELADO", "confirmarSalida"], ["PLANIFICADO", "cerrar"]] as const) {
    expect(() => siguiente(estado, accion)).toThrow("No se puede");
  }
});
