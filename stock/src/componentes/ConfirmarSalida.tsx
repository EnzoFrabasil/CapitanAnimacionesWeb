"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { confirmarSalida } from "@/app/(panel)/eventos/acciones";
import type { Resultado } from "@/lib/accion";
import { Cantidad } from "./Cantidad";
import { Mensaje } from "./FormAccion";
import { Aviso, Foto } from "./piezas";

export interface LineaSalida {
  clave: string;
  productoId: number;
  contenedorId: number | null;
  nombre: string;
  caja: string | null;
  fotoId: string | null;
  reservado: number;
  /** Cuántos hay ahora en el depósito. */
  ahora: number;
  falta: string[];
}

export function ConfirmarSalida({ eventoId, lineas }: { eventoId: number; lineas: LineaSalida[] }) {
  const [cantidades, setCantidades] = useState(() => Object.fromEntries(lineas.map((l) => [l.clave, Math.min(l.reservado, Math.max(0, l.ahora))])));
  const [cargado, setCargado] = useState(false);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [guardando, empezar] = useTransition();
  const total = Object.values(cantidades).reduce((s, n) => s + n, 0);
  return (
    <div className="space-y-3">
      <ul className="space-y-3">
        {lineas.map((l) => (
          <li key={l.clave} className="tarjeta">
            <div className="flex items-center gap-3">
              <Foto id={l.fotoId} nombre={l.nombre} />
              <div className="min-w-0 flex-1">
                <p className="leading-snug font-medium text-marino">{l.nombre}</p>
                <p className="text-sm">{l.caja ? `De ${l.caja}. ` : ""}Reservado: {l.reservado}</p>
              </div>
              <Cantidad valor={cantidades[l.clave]} maximo={Math.max(0, l.ahora)} nombre={l.nombre} cambiar={(n) => { setCantidades((c) => ({ ...c, [l.clave]: n })); setCargado(false); }} />
            </div>
            {l.ahora < l.reservado && <div className="mt-2"><Aviso tono="error">En el depósito hay {Math.max(0, l.ahora)}. Si ya lo tenés, falta registrar la vuelta del evento donde se usó.</Aviso></div>}
            {l.falta.length > 0 && <div className="mt-2"><Aviso>Sale incompleto: falta {l.falta.join(", ")}.</Aviso></div>}
          </li>
        ))}
      </ul>
      <div className="tarjeta space-y-3 border-marino/40">
        <label className="flex items-start gap-3">
          <input type="checkbox" checked={cargado} onChange={(e) => setCargado(e.target.checked)} className="mt-1 size-6 shrink-0 accent-marino" />
          <span className="font-medium text-marino">Revisé la carga y me llevo exactamente esto. Queda registrado a mi nombre y después no se puede quitar.</span>
        </label>
        <Mensaje resultado={resultado} />
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={!cargado || total === 0 || guardando}
            onClick={() => empezar(async () => setResultado(await confirmarSalida(eventoId, lineas.map((l) => ({ productoId: l.productoId, contenedorId: l.contenedorId, cantidad: cantidades[l.clave] })))))}
            className="boton-principal"
          >
            {guardando ? "Guardando…" : "Confirmar salida"}
          </button>
          <Link href={`/eventos/${eventoId}/agregar`} className="boton-secundario">Agregar algo más</Link>
        </div>
      </div>
    </div>
  );
}
