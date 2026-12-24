import { describe, expect, it } from "vitest";
import { avisoPara, calcular, type Uso } from "./disponibilidad";

const h = (hora: number, dia = 9) => new Date(Date.UTC(2027, 0, dia, hora + 3));
const uso = (inicio: Date, fin: Date, cantidad = 1, eventoId = 1): Uso => ({ eventoId, nombre: `Evento ${eventoId}`, inicio, fin, cantidad });
const ventana = { inicio: h(16), fin: h(20) };
const aviso = (total: number, usos: Uso[], pide: number) => {
  const d = calcular(ventana, total, usos);
  return avisoPara({ ...d, otros: [...d.superpuestos, ...d.mismoDia].map((u) => u.nombre) }, pide);
};

describe("disponibilidad", () => {
  it("si se superpone y es el único, no se puede elegir", () => {
    expect(calcular(ventana, 1, [uso(h(12), h(17))]).maximo).toBe(0);
  });
  it("si quedan algunos, deja elegir hasta los que quedan", () => {
    expect(calcular(ventana, 6, [uso(h(12), h(17), 4)]).maximo).toBe(2);
  });
  it("mismo día en otro horario: se puede, con campanita", () => {
    expect(calcular(ventana, 1, [uso(h(10), h(13))]).maximo).toBe(1);
    expect(aviso(1, [uso(h(10), h(13))], 1)).toContain("Puede demorarse");
  });
  it("avisa cuando te llevás lo último, y no avisa si sobra", () => {
    expect(aviso(6, [uso(h(10), h(13), 5)], 1)).toContain("lo último");
    expect(aviso(6, [uso(h(10), h(13), 2)], 1)).toBeNull();
  });
  it("sin otro evento ese día no avisa, aunque sea único", () => {
    expect(aviso(1, [], 1)).toBeNull();
    expect(aviso(1, [uso(h(10, 10), h(13, 10))], 1)).toBeNull();
  });
  it("uno termina justo cuando empieza el otro: no se superponen", () => {
    expect(calcular(ventana, 1, [uso(h(12), h(16))]).maximo).toBe(1);
  });
  it("dos eventos seguidos comparten la misma unidad", () => {
    expect(calcular(ventana, 2, [uso(h(15), h(17), 1, 1), uso(h(18), h(21), 1, 2)]).maximo).toBe(1);
  });
  it("un evento que cruza la medianoche cuenta para los dos días", () => {
    expect(calcular(ventana, 1, [uso(h(22, 8), h(2))]).mismoDia).toHaveLength(1);
  });
});
