"use client";

import { useEffect } from "react";
import { destinoDeClic, type Pagina } from "@/lib/dominio/visitas";
import { enviarEvento } from "@/lib/visitas/cliente";

/**
 * Cuenta la visita a la página (sin cookies) y los clics en los botones de
 * WhatsApp, redes, mapa, email y teléfono. No muestra nada.
 */
export function RegistroVisita({ pagina }: { pagina: Pagina }) {
  useEffect(() => {
    const url = new URL(window.location.href);
    const origen = url.searchParams.get("origen") ?? url.searchParams.get("utm_source") ?? undefined;
    let referrer: string | undefined = document.referrer || undefined;
    let interno = false;
    try {
      if (referrer && new URL(referrer).host === window.location.host) {
        referrer = undefined;
        interno = true;
      }
    } catch {
      referrer = undefined;
    }
    enviarEvento({ tipo: "visita", pagina, referrer, origen, interno });

    const alClic = (e: MouseEvent) => {
      const link = (e.target as Element | null)?.closest?.("a[href]");
      if (!(link instanceof HTMLAnchorElement)) return;
      const destino = destinoDeClic(link.href);
      if (destino) enviarEvento({ tipo: "clic", pagina, detalle: destino });
    };
    // También el clic con la rueda (abrir en otra pestaña).
    document.addEventListener("click", alClic, true);
    document.addEventListener("auxclick", alClic, true);
    return () => {
      document.removeEventListener("click", alClic, true);
      document.removeEventListener("auxclick", alClic, true);
    };
  }, [pagina]);

  return null;
}
