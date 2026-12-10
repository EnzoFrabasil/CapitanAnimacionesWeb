import { describe, expect, it } from "vitest";
import { EDAD_MAXIMA, EDAD_MINIMA } from "@/config/inscripcion";
import { asignarGrupo, calcularEdad, esExcepcion, validarFechaNacimiento } from "./edad";
import { fechaDesdeIso as f, hoyEnArgentina } from "./fechas";

describe("calcularEdad", () => {
  it("cuenta años cumplidos", () => {
    expect(calcularEdad(f("2018-03-10"), f("2026-10-23"))).toBe(8);
  });

  it("el día del cumpleaños ya los cumplió", () => {
    expect(calcularEdad(f("2018-10-23"), f("2026-10-23"))).toBe(8);
  });

  it("el día anterior al cumpleaños todavía no", () => {
    expect(calcularEdad(f("2018-10-24"), f("2026-10-23"))).toBe(7);
    expect(calcularEdad(f("2018-11-01"), f("2026-10-23"))).toBe(7);
  });

  it("nacido un 29 de febrero cumple el 1 de marzo en años no bisiestos", () => {
    expect(calcularEdad(f("2016-02-29"), f("2026-02-28"))).toBe(9);
    expect(calcularEdad(f("2016-02-29"), f("2026-03-01"))).toBe(10);
  });
});

describe("hoyEnArgentina", () => {
  it("usa la fecha de Argentina (UTC-3), no la de UTC", () => {
    // 23/10 a las 01:30 UTC todavía es 22/10 en Buenos Aires.
    expect(hoyEnArgentina(new Date("2026-10-23T01:30:00Z"))).toEqual(f("2026-10-22"));
    expect(hoyEnArgentina(new Date("2026-10-23T03:30:00Z"))).toEqual(f("2026-10-23"));
  });
});

describe("validarFechaNacimiento", () => {
  it("usa la edad permitida de la temporada", () => {
    const rango = { minima: 4, maxima: 13 };
    expect(validarFechaNacimiento(f("2022-10-23"), hoy, rango)).toBeNull(); // 4 años
    expect(validarFechaNacimiento(f("2012-10-24"), hoy, rango)).toBeNull(); // 13 años
    expect(validarFechaNacimiento(f("2023-10-24"), hoy, rango)).toBe(
      "La colonia es para chicos de 4 a 13 años (hoy tendría 2).",
    );
    expect(validarFechaNacimiento(f("2012-10-23"), hoy, rango)).toMatch(/hoy tendría 14/);
  });

  const hoy = f("2026-10-23");

  it("acepta edades dentro del rango", () => {
    expect(validarFechaNacimiento(f("2019-05-01"), hoy)).toBeNull();
    expect(validarFechaNacimiento(f(`${2026 - EDAD_MINIMA}-10-23`), hoy)).toBeNull();
    expect(validarFechaNacimiento(f(`${2026 - EDAD_MAXIMA - 1}-10-24`), hoy)).toBeNull();
  });

  it("rechaza fechas de hoy o futuras", () => {
    expect(validarFechaNacimiento(hoy, hoy)).toMatch(/anterior a hoy/);
    expect(validarFechaNacimiento(f("2027-01-01"), hoy)).toMatch(/anterior a hoy/);
  });

  it("rechaza edades fuera del rango", () => {
    expect(validarFechaNacimiento(f(`${2026 - EDAD_MINIMA}-10-24`), hoy)).toMatch(/es para chicos de/);
    expect(validarFechaNacimiento(f(`${2026 - EDAD_MAXIMA - 1}-10-23`), hoy)).toMatch(/es para chicos de/);
  });
});

describe("excepción de edad (3 años va con los de 4)", () => {
  const hoy = f("2026-10-23");
  const rango = { minima: 4, maxima: 13 };
  const gruposDesde4 = [
    { id: 1, nombre: "4 a 6", edadMin: 4, edadMax: 6 },
    { id: 2, nombre: "7 a 9", edadMin: 7, edadMax: 9 },
  ];

  it("acepta a los de 3 aunque la temporada empiece en 4", () => {
    expect(validarFechaNacimiento(f("2022-10-24"), hoy, rango)).toBeNull(); // 3 años
    expect(esExcepcion(3, rango)).toBe(true);
    expect(esExcepcion(2, rango)).toBe(false);
    expect(esExcepcion(3, { minima: 3, maxima: 13 })).toBe(false); // ya entra sin excepción
    expect(esExcepcion(3, { minima: 5, maxima: 13 })).toBe(false); // no hay "de 4"
  });

  it("los manda al grupo de 4", () => {
    expect(asignarGrupo(3, gruposDesde4)?.id).toBe(1);
    expect(asignarGrupo(2, gruposDesde4)).toBeNull();
  });

  it("se puede apagar", () => {
    expect(esExcepcion(3, rango, null)).toBe(false);
    expect(asignarGrupo(3, gruposDesde4, null)).toBeNull();
  });
});

describe("asignarGrupo", () => {
  const grupos = [
    { id: 1, nombre: "3 a 5", edadMin: 3, edadMax: 5 },
    { id: 2, nombre: "6 a 8", edadMin: 6, edadMax: 8 },
    { id: 3, nombre: "9 a 12", edadMin: 9, edadMax: 12 },
  ];

  it("los límites son inclusivos", () => {
    expect(asignarGrupo(3, grupos)?.id).toBe(1);
    expect(asignarGrupo(5, grupos)?.id).toBe(1);
    expect(asignarGrupo(6, grupos)?.id).toBe(2);
    expect(asignarGrupo(12, grupos)?.id).toBe(3);
  });

  it("devuelve null (sin grupo) si ningún rango contiene la edad", () => {
    expect(asignarGrupo(2, grupos)).toBeNull();
    expect(asignarGrupo(13, grupos)).toBeNull();
    expect(asignarGrupo(7, [])).toBeNull();
  });
});
