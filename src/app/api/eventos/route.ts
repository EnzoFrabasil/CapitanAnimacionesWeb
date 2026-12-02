import { z } from "zod";
import { DESTINOS_CLIC, PAGINAS, PASOS, clasificarOrigen, normalizarCampo } from "@/lib/dominio/visitas";
import { crearRateLimit, ipDeRequest } from "@/lib/rate-limit";
import { cookieSesionDe, ignorarPedido, registrarEventos, type DatosEvento } from "@/lib/visitas/servidor";

// Recibe lo que manda el navegador para las analíticas de visitas (con
// navigator.sendBeacon). Siempre responde 204: nada de esto le importa al
// visitante, y si algo falla la página sigue igual.

const permitir = crearRateLimit({ maximo: 60, ventanaMs: 60 * 1000 });
const TAMANO_MAXIMO = 4_000; // bytes

const pagina = z.enum(PAGINAS);

const evento = z.discriminatedUnion("tipo", [
  z.object({
    tipo: z.literal("visita"),
    pagina,
    referrer: z.string().max(2_000).optional(),
    origen: z.string().max(200).optional(),
    /** Viene de otra página de este mismo sitio (no es una llegada). */
    interno: z.boolean().optional(),
  }),
  z.object({ tipo: z.literal("formulario"), pagina }),
  z.object({ tipo: z.literal("paso"), pagina, detalle: z.enum(PASOS) }),
  z.object({ tipo: z.literal("clic"), pagina, detalle: z.enum(DESTINOS_CLIC) }),
  z.object({ tipo: z.literal("error"), pagina, campos: z.array(z.string().max(80)).max(40) }),
]);

const nada = () => new Response(null, { status: 204 });

export async function POST(request: Request) {
  if (!permitir(ipDeRequest(request.headers))) return nada();
  if (ignorarPedido(request.headers, cookieSesionDe(request.headers))) return nada();

  const texto = await request.text();
  if (texto.length > TAMANO_MAXIMO) return nada();
  let cuerpo: unknown;
  try {
    cuerpo = JSON.parse(texto);
  } catch {
    return nada();
  }
  const resultado = evento.safeParse(cuerpo);
  if (!resultado.success) return nada();
  const e = resultado.data;

  let eventos: DatosEvento[];
  switch (e.tipo) {
    case "visita":
      eventos = [
        {
          tipo: "visita",
          pagina: e.pagina,
          origen:
            e.interno && !e.origen
              ? null
              : clasificarOrigen({
                  origen: e.origen,
                  referrer: e.referrer,
                  userAgent: request.headers.get("user-agent") ?? "",
                  hostPropio: request.headers.get("x-forwarded-host") ?? new URL(request.url).hostname,
                }),
        },
      ];
      break;
    case "error": {
      // Cada campo una vez, sin posiciones ("ninos.2.dni" → "ninos.dni").
      const campos = new Set(e.campos.map(normalizarCampo).filter((c): c is string => c !== null));
      eventos = [...campos].map((detalle) => ({ tipo: "error", pagina: e.pagina, detalle }));
      break;
    }
    case "formulario":
      eventos = [{ tipo: "formulario", pagina: e.pagina }];
      break;
    default:
      eventos = [{ tipo: e.tipo, pagina: e.pagina, detalle: e.detalle }];
  }

  try {
    await registrarEventos(request.headers, eventos);
  } catch (error) {
    console.error("Error al registrar visita:", error instanceof Error ? error.name : "desconocido");
  }
  return nada();
}
