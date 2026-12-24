"use client";

import { useState, useTransition } from "react";
import { registrarVuelta } from "@/app/(panel)/eventos/acciones";
import type { Resultado } from "@/lib/accion";
import { Cantidad } from "./Cantidad";
import { Mensaje } from "./FormAccion";
import { Foto } from "./piezas";

export interface Afuera {
  clave: string;
  productoId: number;
  contenedorId: number | null;
  nombre: string;
  fotoId: string | null;
  cantidad: number;
  consumible: boolean;
}
export interface Opcion {
  id: number;
  nombre: string;
  exigeNota: boolean;
  soloConsumibles: boolean;
}
interface Marca {
  volvieron: number;
  /** Qué pasó con el resto: id del resultado, "reclamo", o "" si todavía no se sabe. */
  resto: string;
  nota: string;
}

export function Vuelta({ eventoId, grupos, opciones, devuelto }: { eventoId: number; grupos: { caja: string | null; piezas: Afuera[] }[]; opciones: Opcion[]; devuelto: number }) {
  const [marcas, setMarcas] = useState<Record<string, Marca>>({});
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [guardando, empezar] = useTransition();
  const todas = grupos.flatMap((g) => g.piezas);
  const de = (p: Afuera): Marca => marcas[p.clave] ?? { volvieron: 0, resto: "", nota: "" };
  const marcar = (p: Afuera, cambio: Partial<Marca>) => setMarcas((m) => ({ ...m, [p.clave]: { ...de(p), ...cambio } }));
  const todo = (piezas: Afuera[]) => setMarcas((m) => ({ ...m, ...Object.fromEntries(piezas.map((p) => [p.clave, { volvieron: p.cantidad, resto: "", nota: "" }])) }));
  const pideNota = (m: Marca) => m.resto === "reclamo" || opciones.some((o) => String(o.id) === m.resto && o.exigeNota);

  const lineas = todas.flatMap((p) => {
    const m = de(p);
    const pieza = { productoId: p.productoId, contenedorId: p.contenedorId };
    const resto = p.cantidad - m.volvieron;
    return [
      ...(m.volvieron > 0 ? [{ ...pieza, cantidad: m.volvieron, resultado: devuelto, nota: null }] : []),
      ...(resto > 0 && m.resto ? [{ ...pieza, cantidad: resto, resultado: m.resto === "reclamo" ? ("reclamo" as const) : Number(m.resto), nota: m.nota || null }] : []),
    ];
  });
  const sinMarcar = todas.filter((p) => de(p).volvieron < p.cantidad && !de(p).resto).length;

  const fila = (p: Afuera) => {
    const m = de(p);
    const resto = p.cantidad - m.volvieron;
    return (
      <li key={p.clave} className="py-3 first:pt-0 last:pb-0">
        <div className="flex items-center gap-3">
          <Foto id={p.fotoId} nombre={p.nombre} clase="size-11" />
          <div className="min-w-0 flex-1">
            <p className="leading-snug font-medium text-marino">{p.nombre}</p>
            <p className="text-sm">{resto === 0 ? "Volvió todo" : `Volvieron ${m.volvieron} de ${p.cantidad}`}</p>
          </div>
          {p.cantidad === 1 ? (
            <button type="button" aria-pressed={m.volvieron === 1} onClick={() => marcar(p, { volvieron: m.volvieron ? 0 : 1, resto: "", nota: "" })} className={m.volvieron ? "boton bg-[#0a7a65] text-white" : "boton-secundario"}>
              {m.volvieron ? "✓ Volvió" : "Volvió"}
            </button>
          ) : (
            <Cantidad valor={m.volvieron} maximo={p.cantidad} nombre={p.nombre} cambiar={(n) => marcar(p, { volvieron: n })} />
          )}
        </div>
        {resto > 0 && (
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <select aria-label={`Qué pasó con ${p.nombre}`} value={m.resto} onChange={(e) => marcar(p, { resto: e.target.value })} className="campo">
              <option value="">{p.cantidad === 1 ? "¿No volvió bien? Elegí qué pasó" : `¿Qué pasó con ${resto === 1 ? "el que falta" : `los otros ${resto}`}?`}</option>
              {opciones.filter((o) => o.id !== devuelto && (!o.soloConsumibles || p.consumible)).map((o) => <option key={o.id} value={o.id}>{o.nombre}</option>)}
              <option value="reclamo">Eso no lo llevamos</option>
            </select>
            {m.resto && <input aria-label={`Explicación sobre ${p.nombre}`} placeholder={pideNota(m) ? "Contá qué pasó (obligatorio)" : "Comentario (opcional)"} value={m.nota} maxLength={300} onChange={(e) => marcar(p, { nota: e.target.value })} className="campo" />}
            {m.resto === "reclamo" && <p className="text-sm sm:col-span-2">Queda como faltante hasta que lo decida un administrador.</p>}
          </div>
        )}
      </li>
    );
  };

  return (
    <div className="space-y-4 pb-36">
      <button type="button" onClick={() => todo(todas)} className="boton-secundario w-full sm:w-auto">Volvió todo, completo y bien</button>
      {grupos.map((g) => (
        <section key={g.caja ?? ""} className="tarjeta">
          {g.caja && (
            <div className="mb-3 flex items-center justify-between gap-3 border-b border-marino/10 pb-3">
              <h2 className="text-lg leading-tight">{g.caja}</h2>
              <button type="button" onClick={() => todo(g.piezas)} className="boton-secundario shrink-0">Volvió completo</button>
            </div>
          )}
          <ul className="divide-y divide-marino/10">{g.piezas.map(fila)}</ul>
        </section>
      ))}
      <div className="fixed inset-x-0 bottom-0 border-t border-marino/15 bg-white px-4 py-3">
        <div className="mx-auto max-w-5xl space-y-2">
          <Mensaje resultado={resultado} />
          <div className="flex items-center gap-3">
            <p className="mr-auto text-sm">{sinMarcar === 0 ? "Todo marcado" : `${sinMarcar} sin marcar: ${sinMarcar === 1 ? "sigue" : "siguen"} afuera`}</p>
            <button type="button" disabled={lineas.length === 0 || guardando} onClick={() => empezar(async () => setResultado(await registrarVuelta(eventoId, lineas)))} className="boton-principal">
              {guardando ? "Guardando…" : "Registrar vuelta"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
