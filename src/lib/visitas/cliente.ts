import type { DestinoClic, Pagina, Paso } from "@/lib/dominio/visitas";

// Envío de eventos de visitas desde el navegador. Nunca falla ni demora la
// página: usa sendBeacon (sigue aunque la persona se vaya a otra página).

export type EventoNavegador =
  | { tipo: "visita"; pagina: Pagina; referrer?: string; origen?: string; interno?: boolean }
  | { tipo: "formulario"; pagina: Pagina }
  | { tipo: "paso"; pagina: Pagina; detalle: Paso }
  | { tipo: "clic"; pagina: Pagina; detalle: DestinoClic }
  | { tipo: "error"; pagina: Pagina; campos: string[] };

export function enviarEvento(evento: EventoNavegador): void {
  try {
    const cuerpo = JSON.stringify(evento);
    if (navigator.sendBeacon?.("/api/eventos", new Blob([cuerpo], { type: "application/json" }))) return;
    void fetch("/api/eventos", {
      method: "POST",
      body: cuerpo,
      keepalive: true,
      headers: { "Content-Type": "application/json" },
    }).catch(() => {});
  } catch {
    // Las analíticas nunca rompen la página.
  }
}
