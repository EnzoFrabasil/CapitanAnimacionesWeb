import { EDAD_MAXIMA, EDAD_MINIMA, EXCEPCION_EDAD } from "@/config/inscripcion";

/** Edad en años cumplidos a una fecha dada (ambas como Date a las 00:00 UTC). */
export function calcularEdad(fechaNacimiento: Date, alDia: Date): number {
  let edad = alDia.getUTCFullYear() - fechaNacimiento.getUTCFullYear();
  const mesDif = alDia.getUTCMonth() - fechaNacimiento.getUTCMonth();
  if (mesDif < 0 || (mesDif === 0 && alDia.getUTCDate() < fechaNacimiento.getUTCDate())) {
    edad--;
  }
  return edad;
}

/** Mensaje de error si la fecha de nacimiento no es válida para inscribir, o null si está bien. */
export function validarFechaNacimiento(
  fechaNacimiento: Date,
  hoy: Date,
  { minima, maxima }: RangoEdadPermitida = { minima: EDAD_MINIMA, maxima: EDAD_MAXIMA },
): string | null {
  if (fechaNacimiento >= hoy) return "La fecha de nacimiento tiene que ser anterior a hoy.";
  const edad = calcularEdad(fechaNacimiento, hoy);
  if (esExcepcion(edad, { minima, maxima })) return null;
  if (edad < minima || edad > maxima) {
    return `La colonia es para chicos de ${minima} a ${maxima} años (hoy tendría ${edad}).`;
  }
  return null;
}

/** Edad permitida para inscribirse (años cumplidos, inclusive). */
export interface RangoEdadPermitida {
  minima: number;
  maxima: number;
}

export interface RangoEdad {
  id: number;
  edadMin: number;
  edadMax: number;
}

/**
 * ¿Es un chico de la excepción de edad (ver EXCEPCION_EDAD)? Por ejemplo, uno
 * de 3 años cuando la temporada empieza en 4: se lo acepta y va con los de 4.
 */
export function esExcepcion(
  edad: number,
  { minima, maxima }: RangoEdadPermitida,
  excepcion: typeof EXCEPCION_EDAD = EXCEPCION_EDAD,
): boolean {
  return (
    excepcion !== null &&
    edad === excepcion.edad &&
    edad < minima &&
    minima <= excepcion.vaComo &&
    excepcion.vaComo <= maxima
  );
}

/**
 * Grupo cuyo rango (inclusivo) contiene la edad, o null si no hay ninguno
 * ("sin grupo"). Los chicos de la excepción de edad (3 años) van al grupo de
 * su edad si existe y, si no, al de la edad "vaComo" (4 años).
 */
export function asignarGrupo<T extends RangoEdad>(
  edad: number,
  grupos: readonly T[],
  excepcion: typeof EXCEPCION_EDAD = EXCEPCION_EDAD,
): T | null {
  const buscar = (e: number) => grupos.find((g) => g.edadMin <= e && e <= g.edadMax) ?? null;
  const grupo = buscar(edad);
  if (grupo || excepcion === null || edad !== excepcion.edad) return grupo;
  return buscar(excepcion.vaComo);
}
