import { describe, expect, it } from "vitest";
import {
  clasificarOrigen,
  destinoDeClic,
  diasEntre,
  esBot,
  leerPeriodo,
  limpiarOrigen,
  nombreOrigen,
  normalizarCampo,
  rangoDeTemporada,
} from "./visitas";

const CHROME = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36";
const base = { userAgent: CHROME, hostPropio: "capitananimaciones.com.ar" };

describe("visitas", () => {
  it("reconoce los botones externos", () => {
    expect(destinoDeClic("https://wa.me/5491112345678?text=Hola")).toBe("whatsapp");
    expect(destinoDeClic("https://api.whatsapp.com/send?phone=54911")).toBe("whatsapp");
    expect(destinoDeClic("https://www.instagram.com/capitan")).toBe("instagram");
    expect(destinoDeClic("https://m.facebook.com/capitan")).toBe("facebook");
    expect(destinoDeClic("https://www.google.com/maps/search/?api=1&query=x")).toBe("mapa");
    expect(destinoDeClic("https://maps.app.goo.gl/abc")).toBe("mapa");
    expect(destinoDeClic("mailto:hola@ejemplo.com")).toBe("email");
    expect(destinoDeClic("tel:+5491112345678")).toBe("telefono");
    expect(destinoDeClic("https://capitananimaciones.com.ar/inscripcion")).toBeNull();
    expect(destinoDeClic("https://www.google.com/search?q=colonia")).toBeNull();
    expect(destinoDeClic("no es un link")).toBeNull();
  });

  it("clasifica el origen de la visita", () => {
    expect(clasificarOrigen({ ...base, origen: "Folleto Escuela" })).toBe("link:folleto-escuela");
    expect(clasificarOrigen({ ...base, origen: "ig" })).toBe("instagram");
    expect(clasificarOrigen({ ...base, origen: "WhatsApp" })).toBe("whatsapp");
    expect(clasificarOrigen({ ...base, referrer: "https://l.instagram.com/?u=x" })).toBe("instagram");
    expect(clasificarOrigen({ ...base, referrer: "https://www.google.com.ar/" })).toBe("google");
    expect(clasificarOrigen({ ...base, referrer: "https://duckduckgo.com/" })).toBe("buscador");
    expect(clasificarOrigen({ ...base, referrer: "https://blog.ejemplo.com/nota" })).toBe("sitio:blog.ejemplo.com");
    expect(clasificarOrigen({ ...base, referrer: "" })).toBe("directo");
    // Navegación dentro del mismo sitio: no es una llegada.
    expect(clasificarOrigen({ ...base, referrer: "https://www.capitananimaciones.com.ar/" })).toBeNull();
    // Navegador interno de Instagram sin referrer.
    expect(clasificarOrigen({ ...base, userAgent: `${CHROME} Instagram 300.0.0` })).toBe("instagram");
    expect(clasificarOrigen({ ...base, userAgent: `${CHROME} [FBAN/FB4A;FBAV/400.0]` })).toBe("facebook");
  });

  it("limpia las etiquetas de los links y les pone nombre", () => {
    expect(limpiarOrigen("  Historia Instagram!! ")).toBe("historia-instagram");
    expect(limpiarOrigen("Recepción")).toBe("recepcion");
    expect(limpiarOrigen("---")).toBeNull();
    expect(nombreOrigen("link:folleto")).toBe("Link «folleto»");
    expect(nombreOrigen("sitio:ejemplo.com")).toBe("ejemplo.com");
    expect(nombreOrigen("google")).toBe("Google");
  });

  it("descarta bots y previsualizaciones de links", () => {
    expect(esBot("Googlebot/2.1 (+http://www.google.com/bot.html)")).toBe(true);
    expect(esBot("WhatsApp/2.23.20.0 A")).toBe(true);
    expect(esBot("facebookexternalhit/1.1")).toBe(true);
    expect(esBot("")).toBe(true);
    expect(esBot(CHROME)).toBe(false);
  });

  it("normaliza los campos con error sin guardar texto", () => {
    expect(normalizarCampo("ninos.2.dni")).toBe("ninos.dni");
    expect(normalizarCampo("contactos.0.whatsapp")).toBe("contactos.whatsapp");
    expect(normalizarCampo("ninos.0.dias.3")).toBe("ninos.dias");
    expect(normalizarCampo("aceptaPrivacidad")).toBe("aceptaPrivacidad");
    expect(normalizarCampo("Juan Pérez")).toBeNull();
    expect(normalizarCampo("ninos.0.12345678")).toBe("ninos");
    expect(normalizarCampo("")).toBeNull();
  });

  it("lee el período pedido", () => {
    const temporada = { desde: "2026-10-01", hasta: "2026-12-01" };
    const hoy = "2026-12-01";
    expect(leerPeriodo({}, hoy, temporada)).toEqual({ clave: "temporada", ...temporada });
    expect(leerPeriodo({ periodo: "7" }, hoy, temporada)).toEqual({ clave: "7", desde: "2026-11-25", hasta: hoy });
    expect(leerPeriodo({ periodo: "30" }, hoy, temporada)).toEqual({ clave: "30", desde: "2026-11-02", hasta: hoy });
    expect(leerPeriodo({ periodo: "rango", desde: "2026-11-20", hasta: "2026-11-10" }, hoy, temporada)).toEqual({
      clave: "rango",
      desde: "2026-11-10",
      hasta: "2026-11-20",
    });
    // No pasa de hoy.
    expect(leerPeriodo({ periodo: "rango", desde: "2026-11-20", hasta: "2027-01-10" }, hoy, temporada).hasta).toBe(hoy);
    // Fechas inválidas: vuelve a la temporada.
    expect(leerPeriodo({ periodo: "rango", desde: "2026-02-31" }, hoy, temporada).clave).toBe("temporada");
    expect(leerPeriodo({ periodo: "cualquiera" }, hoy, temporada).clave).toBe("temporada");
  });

  it("calcula las fechas de una temporada", () => {
    expect(rangoDeTemporada("2026-10-01", null, "2026-12-01")).toEqual({ desde: "2026-10-01", hasta: "2026-12-01" });
    expect(rangoDeTemporada("2025-09-01", "2026-10-01", "2026-12-01")).toEqual({ desde: "2025-09-01", hasta: "2026-09-30" });
    expect(rangoDeTemporada("2026-10-01", "2026-10-01", "2026-12-01")).toEqual({ desde: "2026-09-30", hasta: "2026-09-30" });
    expect(diasEntre("2026-11-29", "2026-12-02")).toEqual(["2026-11-29", "2026-11-30", "2026-12-01", "2026-12-02"]);
  });
});
