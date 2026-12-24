"use client";

import { useActionState, type ReactNode } from "react";
import type { Resultado } from "@/lib/accion";

type Accion = (previo: Resultado | null, datos: FormData) => Promise<Resultado>;

export function Mensaje({ resultado }: { resultado: Resultado | null }) {
  if (!resultado) return null;
  if (!resultado.ok) return <p role="alert" className="rounded-lg bg-rojo/10 px-3 py-2 text-sm font-medium text-rojo">{resultado.error}</p>;
  return resultado.mensaje ? <p role="status" className="rounded-lg bg-verde/10 px-3 py-2 text-sm font-medium text-[#0a6b58]">{resultado.mensaje}</p> : null;
}

export function FormAccion({ accion, boton, clase = "boton-principal", children, className = "space-y-3" }: { accion: Accion; boton: string; clase?: string; children?: ReactNode; className?: string }) {
  const [resultado, enviar, pendiente] = useActionState(accion, null);
  return (
    <form action={enviar} className={className}>
      {children}
      <Mensaje resultado={resultado} />
      <button type="submit" disabled={pendiente} className={clase}>
        {pendiente ? "Guardando…" : boton}
      </button>
    </form>
  );
}

/** Botón que primero abre un renglón para explicar por qué. */
export function ConMotivo({ accion, abrir, boton, etiqueta, clase = "boton-secundario", children }: { accion: Accion; abrir: string; boton: string; etiqueta: string; clase?: string; children?: ReactNode }) {
  return (
    <details className="group open:w-full">
      <summary className={`${clase} list-none group-open:mb-2 [&::-webkit-details-marker]:hidden`}>{abrir}</summary>
      <div className="rounded-xl border border-marino/15 bg-white p-3">
        <FormAccion accion={accion} boton={boton} clase={clase}>
          {children}
          <label className="block">
            <span className="etiqueta">{etiqueta}</span>
            <input name="nota" required maxLength={300} className="campo" />
          </label>
        </FormAccion>
      </div>
    </details>
  );
}
