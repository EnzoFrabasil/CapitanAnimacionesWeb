"use client";

import { useState, useTransition } from "react";
import { claseBoton } from "@/components/admin/estilos";
import type { ResultadoAccion } from "@/lib/admin/resultado";
import { borrarDePapelera, restaurarDePapelera } from "./acciones";

export function BotonesPapelera({ id, nombre }: { id: number; nombre: string }) {
  const [pendiente, iniciar] = useTransition();
  const [resultado, setResultado] = useState<ResultadoAccion | null>(null);

  const restaurar = () => iniciar(async () => setResultado(await restaurarDePapelera(id)));

  const borrar = () => {
    if (!window.confirm(`¿Borrar a ${nombre} para siempre? Ya no se va a poder recuperar.`)) return;
    iniciar(async () => setResultado(await borrarDePapelera(id)));
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" onClick={restaurar} disabled={pendiente} className={claseBoton.primario}>
          {pendiente ? "…" : "Restaurar"}
        </button>
        <button type="button" onClick={borrar} disabled={pendiente} className={claseBoton.peligro}>
          Borrar para siempre
        </button>
      </div>
      {resultado && !resultado.ok && (
        <p role="alert" className="text-right text-sm text-rojo">
          {resultado.errores.join(" ")}
        </p>
      )}
    </div>
  );
}
