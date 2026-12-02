import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { COOKIE_SESION, pareceSesion } from "@/lib/auth/sesion";
import { fechaAIso, hoyEnArgentina } from "@/lib/dominio/fechas";
import { esBot, type TipoEvento } from "@/lib/dominio/visitas";
import { prisma } from "@/lib/prisma";
import { ipDeRequest } from "@/lib/rate-limit";

// Registro de visitas sin cookies. El visitante se identifica con un hash de su
// IP y su navegador mezclados con una clave al azar que cambia cada día. La
// clave del día anterior se pisa, así que nadie (tampoco nosotros) puede volver
// a calcular los códigos viejos ni saber qué IP había detrás.

const CLAVE_AJUSTE = "visitasClaveDelDia";

let claveEnMemoria: { dia: string; clave: string } | null = null;

/** Clave al azar del día (compartida entre las instancias del servidor a través de la base). */
async function claveDelDia(dia: string): Promise<string> {
  if (claveEnMemoria?.dia === dia) return claveEnMemoria.clave;

  const nueva = JSON.stringify({ dia, clave: randomBytes(32).toString("base64url") });
  // Solo reemplaza la guardada si es de un día anterior: si dos instancias
  // arrancan el día a la vez, gana la primera y las dos usan la misma.
  await prisma.$executeRaw`
    INSERT INTO "Ajuste" ("clave", "valor", "actualizadoEn")
    VALUES (${CLAVE_AJUSTE}, ${nueva}::jsonb, now())
    ON CONFLICT ("clave") DO UPDATE
      SET "valor" = EXCLUDED."valor", "actualizadoEn" = now()
      WHERE ("Ajuste"."valor" ->> 'dia') IS NULL OR ("Ajuste"."valor" ->> 'dia') < (EXCLUDED."valor" ->> 'dia')`;

  const guardada = await prisma.ajuste.findUnique({ where: { clave: CLAVE_AJUSTE } });
  const valor = guardada?.valor as { dia?: string; clave?: string } | undefined;
  if (!valor?.clave) throw new Error("No se pudo leer la clave de visitas del día.");
  claveEnMemoria = { dia, clave: valor.clave };
  return valor.clave;
}

/** ¿Hay que ignorar este pedido? Bots, y quien tiene abierta una sesión del panel (el equipo). */
export function ignorarPedido(headers: Headers, cookieSesion: string | undefined): boolean {
  return esBot(headers.get("user-agent") ?? "") || pareceSesion(cookieSesion);
}

/** Valor de la cookie de sesión del panel en los headers de un pedido. */
export function cookieSesionDe(headers: Headers): string | undefined {
  const cookies = headers.get("cookie") ?? "";
  for (const parte of cookies.split(";")) {
    const [nombre, ...valor] = parte.trim().split("=");
    if (nombre === COOKIE_SESION) return decodeURIComponent(valor.join("="));
  }
  return undefined;
}

export interface DatosEvento {
  tipo: TipoEvento;
  pagina?: string | null;
  detalle?: string | null;
  origen?: string | null;
}

/** Guarda uno o más eventos de un mismo visitante. */
export async function registrarEventos(headers: Headers, eventos: DatosEvento[]): Promise<void> {
  if (eventos.length === 0) return;
  const hoy = hoyEnArgentina();
  const dia = fechaAIso(hoy);
  const clave = await claveDelDia(dia);
  const visitante = createHash("sha256")
    .update(`${clave}|${ipDeRequest(headers)}|${headers.get("user-agent") ?? ""}`)
    .digest("base64url")
    .slice(0, 22);

  await prisma.evento.createMany({
    data: eventos.map((e) => ({
      dia: hoy,
      tipo: e.tipo,
      visitante,
      pagina: e.pagina ?? null,
      detalle: e.detalle ?? null,
      origen: e.origen ?? null,
    })),
  });
}
