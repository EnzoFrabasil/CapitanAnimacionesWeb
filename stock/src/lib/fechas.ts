// Todo se muestra y se carga en hora argentina (UTC-3, sin horario de verano).
const ZONA = "America/Argentina/Buenos_Aires";
const formato = (opciones: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("es-AR", { timeZone: ZONA, hourCycle: "h23", ...opciones });

const fDia = formato({ weekday: "short", day: "numeric", month: "short" });
const fHora = formato({ hour: "2-digit", minute: "2-digit" });
const fCompleta = formato({ day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" });
const fClave = new Intl.DateTimeFormat("en-CA", { timeZone: ZONA });

/** "2027-01-09": el día en Argentina. */
export const claveDia = (d: Date) => fClave.format(d);
export const dia = (d: Date) => fDia.format(d);
export const hora = (d: Date) => fHora.format(d);
export const fechaYHora = (d: Date) => fCompleta.format(d).replace(",", "");

/** "sáb 9 ene, 10:00 a 14:00", o con los dos días si termina otro día. */
export function rango(inicio: Date, fin: Date): string {
  return claveDia(inicio) === claveDia(fin)
    ? `${dia(inicio)}, ${hora(inicio)} a ${hora(fin)}`
    : `${dia(inicio)} ${hora(inicio)} a ${dia(fin)} ${hora(fin)}`;
}

/** Valor para <input type="datetime-local">. */
export const paraInput = (d: Date) => `${claveDia(d)}T${hora(d)}`;
/** De <input type="datetime-local"> a fecha. */
export function deInput(valor: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(valor)) return null;
  const d = new Date(`${valor}:00-03:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}
