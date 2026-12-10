// Límites del formulario de inscripción. Cambiarlos acá alcanza para que
// se apliquen en el formulario y en la API.

/**
 * Edad mínima y máxima (en años cumplidos, inclusive) por defecto. Cada
 * temporada tiene las suyas (Configuración → temporada).
 */
export const EDAD_MINIMA = 2;
export const EDAD_MAXIMA = 17;

/**
 * Excepción (por ahora): los chicos de 3 años pueden anotarse aunque la
 * temporada empiece en 4, y van automáticamente al grupo de 4 (muchos cumplen
 * 4 durante la colonia). Para sacarla, poné `null`.
 */
export const EXCEPCION_EDAD: { edad: number; vaComo: number } | null = { edad: 3, vaComo: 4 };

/** Máximo de chicos por formulario (menos si quedan menos lugares en el cupo). */
export const MAX_NINOS_POR_INSCRIPCION = 6;

/**
 * Versión del texto de /privacidad. Se guarda con cada inscripción como
 * constancia de qué aceptó la familia: cambiala cada vez que edites ese texto.
 */
export const VERSION_PRIVACIDAD = "2026-12";

export const LARGO_MAXIMO = {
  nombre: 80,
  parentesco: 40,
  email: 120,
  infoAdicional: 2000,
} as const;
