import { fechaAIso, fechaDesdeIso, fechaDesdeIsoONull, sumarDias } from "@/lib/dominio/fechas";

// Visitas a la web (sin acceso a la base): qué se registra, de dónde viene cada
// visitante y cómo se muestra en el panel. Ver el modelo Evento en schema.prisma.

export const PAGINAS = ["/", "/inscripcion", "/privacidad"] as const;
export type Pagina = (typeof PAGINAS)[number];

export const PASOS = ["contactos", "ninos"] as const;
export type Paso = (typeof PASOS)[number];

export const DESTINOS_CLIC = ["whatsapp", "instagram", "facebook", "tiktok", "youtube", "mapa", "email", "telefono"] as const;
export type DestinoClic = (typeof DESTINOS_CLIC)[number];

/** Eventos que puede mandar el navegador ("envio" lo registra solo el servidor). */
export const TIPOS_DEL_NAVEGADOR = ["visita", "formulario", "paso", "clic", "error"] as const;
export type TipoEvento = (typeof TIPOS_DEL_NAVEGADOR)[number] | "envio";

// ── Clics ───────────────────────────────────────────────────────────────────

const coincide = (host: string, dominio: string) => host === dominio || host.endsWith(`.${dominio}`);

/** Qué botón externo es un link (null si no es uno de los que se cuentan). */
export function destinoDeClic(href: string): DestinoClic | null {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  if (url.protocol === "mailto:") return "email";
  if (url.protocol === "tel:") return "telefono";
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const host = url.hostname.toLowerCase();
  if (["wa.me", "whatsapp.com", "wa.link"].some((d) => coincide(host, d))) return "whatsapp";
  if (coincide(host, "instagram.com")) return "instagram";
  if (["facebook.com", "fb.com", "fb.me", "m.me"].some((d) => coincide(host, d))) return "facebook";
  if (coincide(host, "tiktok.com")) return "tiktok";
  if (["youtube.com", "youtu.be"].some((d) => coincide(host, d))) return "youtube";
  if (
    coincide(host, "maps.google.com") ||
    coincide(host, "maps.app.goo.gl") ||
    (host === "goo.gl" && url.pathname.startsWith("/maps")) ||
    (/(^|\.)google\.[a-z.]+$/.test(host) && url.pathname.startsWith("/maps"))
  ) {
    return "mapa";
  }
  return null;
}

// ── Origen ──────────────────────────────────────────────────────────────────

/** Orígenes conocidos (con nombre propio en el panel). */
const ORIGENES = ["directo", "instagram", "facebook", "whatsapp", "google", "buscador", "tiktok"] as const;

const sinWww = (host: string) => host.toLowerCase().replace(/^www\./, "");

function hostDe(url: string | undefined): string | null {
  if (!url) return null;
  try {
    const host = new URL(url).hostname;
    return host ? sinWww(host) : null;
  } catch {
    return null;
  }
}

/** Valor de ?origen= limpio: minúsculas, sin acentos, solo letras, números y guiones. */
export function limpiarOrigen(valor: string | undefined | null): string | null {
  if (!valor) return null;
  const limpio = valor
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return limpio || null;
}

/**
 * De dónde llegó un visitante. Devuelve null si viene de otra página del mismo
 * sitio (no es una llegada). Orden: link etiquetado (?origen= o utm_source),
 * página anterior (referrer), navegador interno de Instagram/Facebook, directo.
 */
export function clasificarOrigen({
  origen,
  referrer,
  userAgent,
  hostPropio,
}: {
  origen?: string | null;
  referrer?: string;
  userAgent: string;
  hostPropio: string;
}): string | null {
  const etiqueta = limpiarOrigen(origen);
  if (etiqueta) {
    if (etiqueta === "ig") return "instagram";
    if (etiqueta === "fb") return "facebook";
    if (etiqueta === "wa") return "whatsapp";
    return (ORIGENES as readonly string[]).includes(etiqueta) ? etiqueta : `link:${etiqueta}`;
  }

  const host = hostDe(referrer);
  if (host && host === sinWww(hostPropio.split(":")[0])) return null;
  if (host) {
    if (coincide(host, "instagram.com")) return "instagram";
    if (["facebook.com", "fb.com", "messenger.com"].some((d) => coincide(host, d))) return "facebook";
    if (["whatsapp.com", "wa.me"].some((d) => coincide(host, d))) return "whatsapp";
    if (/(^|\.)google\.[a-z.]+$/.test(host) || host === "com.google.android.googlequicksearchbox") return "google";
    if (["bing.com", "duckduckgo.com", "yahoo.com", "ecosia.org", "search.brave.com"].some((d) => coincide(host, d))) {
      return "buscador";
    }
    if (coincide(host, "tiktok.com")) return "tiktok";
  }
  // Los navegadores internos de las apps muchas veces no mandan la página anterior.
  if (/Instagram/i.test(userAgent)) return "instagram";
  if (/FBAN|FBAV|FB_IAB/i.test(userAgent)) return "facebook";
  if (host) return `sitio:${host.slice(0, 80)}`;
  return "directo";
}

const NOMBRES_ORIGEN: Record<string, string> = {
  directo: "Directo o sin datos",
  instagram: "Instagram",
  facebook: "Facebook",
  whatsapp: "WhatsApp",
  google: "Google",
  buscador: "Otros buscadores",
  tiktok: "TikTok",
};

export function nombreOrigen(origen: string): string {
  if (origen.startsWith("link:")) return `Link «${origen.slice(5)}»`;
  if (origen.startsWith("sitio:")) return origen.slice(6);
  return NOMBRES_ORIGEN[origen] ?? origen;
}

// ── Bots ────────────────────────────────────────────────────────────────────

const BOTS =
  /bot|crawl|spider|slurp|scrap|preview|facebookexternalhit|WhatsApp\/|TelegramBot|Lighthouse|PageSpeed|HeadlessChrome|Playwright|Puppeteer|curl\/|wget|python|axios|node-fetch|Go-http-client|java\//i;

export function esBot(userAgent: string): boolean {
  return userAgent.trim() === "" || BOTS.test(userAgent);
}

// ── Campos con error ───────────────────────────────────────────────────────

/**
 * Campo del formulario sin los números de posición: "ninos.2.dni" → "ninos.dni".
 * Devuelve null si no tiene forma de campo (así nunca se guarda texto escrito).
 */
export function normalizarCampo(path: string): string | null {
  if (typeof path !== "string" || path.length > 80) return null;
  const partes = path.split(".").filter((p) => !/^\d+$/.test(p));
  if (partes.length === 0 || !partes.every((p) => /^[a-zA-Z]{1,30}$/.test(p))) return null;
  return partes.slice(0, 2).join(".");
}

const NOMBRES_CAMPO: Record<string, string> = {
  contactos: "Contactos (en general)",
  "contactos.nombre": "Contacto: nombre",
  "contactos.apellido": "Contacto: apellido",
  "contactos.parentesco": "Contacto: parentesco",
  "contactos.whatsapp": "Contacto: WhatsApp",
  "contactos.whatsappAlt": "Contacto: otro WhatsApp",
  "contactos.email": "Contacto: email",
  ninos: "Chicos (en general)",
  "ninos.nombre": "Chico/a: nombre",
  "ninos.apellido": "Chico/a: apellido",
  "ninos.dni": "Chico/a: DNI",
  "ninos.fechaNacimiento": "Chico/a: fecha de nacimiento",
  "ninos.infoAdicional": "Chico/a: información adicional",
  "ninos.modalidad": "Chico/a: forma de asistir",
  "ninos.semanas": "Chico/a: opciones elegidas",
  "ninos.dias": "Chico/a: días elegidos",
  aceptaPrivacidad: "Casilla de aceptación",
};

export const nombreCampo = (campo: string) => NOMBRES_CAMPO[campo] ?? campo;

const NOMBRES_CLIC: Record<DestinoClic, string> = {
  whatsapp: "WhatsApp",
  instagram: "Instagram",
  facebook: "Facebook",
  tiktok: "TikTok",
  youtube: "YouTube",
  mapa: "Mapa / cómo llegar",
  email: "Email",
  telefono: "Teléfono",
};

export const nombreClic = (destino: string) => NOMBRES_CLIC[destino as DestinoClic] ?? destino;

const NOMBRES_PAGINA: Record<Pagina, string> = {
  "/": "inicio",
  "/inscripcion": "inscripción",
  "/privacidad": "privacidad",
};

export const nombrePagina = (pagina: string) => NOMBRES_PAGINA[pagina as Pagina] ?? pagina;

// ── Período del panel ──────────────────────────────────────────────────────

export const OPCIONES_PERIODO = [
  { clave: "temporada", nombre: "Temporada elegida arriba" },
  { clave: "7", nombre: "Últimos 7 días" },
  { clave: "30", nombre: "Últimos 30 días" },
  { clave: "90", nombre: "Últimos 90 días" },
  { clave: "rango", nombre: "Fechas a elección" },
] as const;
export type ClavePeriodo = (typeof OPCIONES_PERIODO)[number]["clave"];

export interface Periodo {
  clave: ClavePeriodo;
  /** aaaa-mm-dd, inclusive. */
  desde: string;
  hasta: string;
}

/** Como mucho dos años por consulta. */
const DIAS_MAXIMOS = 731;

const primero = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/**
 * Período pedido en la URL (?periodo=7 | 30 | 90 | rango&desde=…&hasta=… | temporada).
 * `temporada` son las fechas que abarca la temporada elegida en el panel.
 */
export function leerPeriodo(
  params: Record<string, string | string[] | undefined>,
  hoy: string,
  temporada: { desde: string; hasta: string },
): Periodo {
  const clave = primero(params.periodo);

  if (clave === "7" || clave === "30" || clave === "90") {
    return { clave, desde: fechaAIso(sumarDias(fechaDesdeIso(hoy), -(Number(clave) - 1))), hasta: hoy };
  }

  if (clave === "rango") {
    let desde = fechaDesdeIsoONull(primero(params.desde) ?? "");
    let hasta = fechaDesdeIsoONull(primero(params.hasta) ?? "");
    if (desde || hasta) {
      const fin = fechaDesdeIso(hoy);
      hasta ??= fin;
      desde ??= hasta;
      if (desde > hasta) [desde, hasta] = [hasta, desde];
      if (hasta > fin) hasta = fin;
      if (desde > hasta) desde = hasta;
      const minimo = sumarDias(hasta, -(DIAS_MAXIMOS - 1));
      if (desde < minimo) desde = minimo;
      return { clave, desde: fechaAIso(desde), hasta: fechaAIso(hasta) };
    }
  }

  return { clave: "temporada", ...temporada };
}

/**
 * Fechas que abarca una temporada para las visitas: desde el día en que se creó
 * hasta el día anterior a que se creó la siguiente (o hasta hoy si es la última).
 */
export function rangoDeTemporada(creada: string, siguienteCreada: string | null, hoy: string) {
  let hasta = siguienteCreada ? fechaAIso(sumarDias(fechaDesdeIso(siguienteCreada), -1)) : hoy;
  if (hasta > hoy) hasta = hoy;
  const desde = creada > hasta ? hasta : creada;
  return { desde, hasta };
}

/** Todos los días entre dos fechas (inclusive). */
export function diasEntre(desde: string, hasta: string): string[] {
  const dias: string[] = [];
  for (let d = fechaDesdeIso(desde); fechaAIso(d) <= hasta; d = sumarDias(d, 1)) dias.push(fechaAIso(d));
  return dias;
}

/** Porcentaje entero (0 si no hay base). */
export const porcentaje = (parte: number, total: number) => (total > 0 ? Math.round((parte / total) * 100) : 0);
