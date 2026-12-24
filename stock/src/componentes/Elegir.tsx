"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { confirmarSalida, reservar } from "@/app/(panel)/eventos/acciones";
import type { Elegible } from "@/consultas/catalogo";
import type { Resultado } from "@/lib/accion";
import { avisoPara } from "@/modulos/reservas/disponibilidad";
import { Cantidad } from "./Cantidad";
import { Mensaje } from "./FormAccion";
import { Aviso, Foto } from "./piezas";

const sinAcentos = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Lista para elegir productos: arma la reserva, o suma una salida si el evento ya está en curso. */
export function Elegir({ eventoId, productos, inicial, modo }: { eventoId: number; productos: Elegible[]; inicial: Record<string, number>; modo: "reserva" | "salida" }) {
  const [elegido, setElegido] = useState(inicial);
  const [busqueda, setBusqueda] = useState("");
  const [categoria, setCategoria] = useState("");
  const [tarde, setTarde] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [guardando, empezar] = useTransition();

  const todos = useMemo(() => new Map(productos.flatMap((p) => [p, ...p.piezas]).map((p) => [p.clave, p])), [productos]);
  const categorias = [...new Set(productos.map((p) => p.categoria))].sort();
  const buscado = sinAcentos(busqueda.trim());
  const coincide = (p: Elegible) => sinAcentos(p.nombre).includes(buscado);
  const visibles = productos.filter((p) => (!categoria || p.categoria === categoria) && (!buscado || coincide(p) || p.piezas.some(coincide)));
  const cuantos = Object.values(elegido).reduce((s, n) => s + n, 0);
  const cambio = [...new Set([...Object.keys(elegido), ...Object.keys(inicial)])].some((k) => (elegido[k] ?? 0) !== (inicial[k] ?? 0));

  const poner = (clave: string, n: number) => {
    setElegido((e) => ({ ...e, [clave]: n }));
    setResultado(null);
  };
  const guardar = () =>
    empezar(async () => {
      const claves = modo === "reserva" ? new Set([...Object.keys(elegido), ...Object.keys(inicial)]) : Object.keys(elegido).filter((k) => elegido[k] > 0);
      const piezas = [...claves].flatMap((k) => {
        const p = todos.get(k);
        return p ? [{ productoId: p.productoId, contenedorId: p.contenedorId, cantidad: elegido[k] ?? 0 }] : [];
      });
      setResultado(modo === "reserva" ? await reservar(eventoId, piezas) : await confirmarSalida(eventoId, piezas, tarde ? motivo : null));
    });

  const fila = (p: Elegible, chica = false) => {
    const n = elegido[p.clave] ?? 0;
    // Lo que ya se llevaron se tiene que poder anotar aunque figure como no disponible.
    const maximo = tarde ? 99 : p.maximo;
    const aviso = tarde ? null : avisoPara(p, n);
    const bloqueado = maximo === 0 && n === 0;
    return (
      <>
        <div className="flex items-center gap-3">
          {!chica && <span className={bloqueado ? "opacity-45 grayscale" : ""}><Foto id={p.fotoId} nombre={p.nombre} /></span>}
          <div className="min-w-0 flex-1">
            <p className={`leading-snug font-medium ${bloqueado ? "text-texto/80" : "text-marino"}`}>{p.nombre}</p>
            <p className="text-sm">{bloqueado ? p.motivo : tarde ? "" : p.maximo === 1 ? "1 disponible" : `${p.maximo} disponibles`}</p>
          </div>
          {bloqueado ? <span className="rounded-lg bg-marino/8 px-2.5 py-1.5 text-xs font-semibold text-marino/80">No disponible</span> : <Cantidad valor={n} maximo={maximo} nombre={p.nombre} cambiar={(v) => poner(p.clave, v)} />}
        </div>
        {n > maximo && <div className="mt-2"><Aviso tono="error">Ya no alcanza: {p.motivo ?? `quedan ${p.maximo}`}. Bajá la cantidad.</Aviso></div>}
        {aviso && <div className="mt-2"><Aviso>{aviso}</Aviso></div>}
        {n > 0 && p.falta.length > 0 && <div className="mt-2"><Aviso>Incompleto: falta {p.falta.join(", ")}.</Aviso></div>}
        {n > 0 &&
          p.sugeridos.filter((s) => !elegido[s.clave] && (todos.get(s.clave)?.maximo ?? 0) > 0).map((s) => (
            <button key={s.clave} type="button" onClick={() => poner(s.clave, 1)} className="mt-2 w-full rounded-lg bg-azul/10 px-3 py-2.5 text-left text-sm font-medium text-[#0b5a86]">
              ¿Llevás también {s.nombre}? Tocá para sumarlo
            </button>
          ))}
      </>
    );
  };

  return (
    <div className="pb-40">
      {modo === "salida" && (
        <div className="tarjeta mb-4">
          <label className="flex items-start gap-3">
            <input type="checkbox" checked={tarde} onChange={(e) => { setTarde(e.target.checked); setElegido({}); }} className="mt-1 size-5 accent-marino" />
            <span>
              <span className="font-medium text-marino">Ya nos lo habíamos llevado y no lo anotamos</span>
              <span className="block text-sm">Queda marcado como declarado tarde. Si lo estás sacando ahora, dejalo sin marcar.</span>
            </span>
          </label>
          {tarde && (
            <label className="mt-3 block">
              <span className="etiqueta">¿Por qué no se anotó antes?</span>
              <input value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={300} className="campo" />
            </label>
          )}
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-[1fr_16rem]">
        <input type="search" aria-label="Buscar producto" placeholder="Buscar producto" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} className="campo" />
        <select aria-label="Categoría" value={categoria} onChange={(e) => setCategoria(e.target.value)} className="campo">
          <option value="">Todas las categorías</option>
          {categorias.map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>
      <ul className="mt-4 grid items-start gap-3 md:grid-cols-2">
        {visibles.map((p) => (
          <li key={p.clave} className={`tarjeta ${elegido[p.clave] ? "border-marino/50" : ""}`}>
            {fila(p)}
            {p.piezas.length > 0 && (
              <details className="mt-3 border-t border-marino/10 pt-2" open={buscado ? p.piezas.some(coincide) && !coincide(p) : undefined}>
                <summary className="py-1 text-sm font-medium text-marino">Llevar solo algo de adentro ({p.piezas.length})</summary>
                <ul className="mt-2 space-y-3">
                  {p.piezas.map((x) => <li key={x.clave}>{fila(x, true)}</li>)}
                </ul>
              </details>
            )}
          </li>
        ))}
      </ul>
      {visibles.length === 0 && <p className="py-8 text-center">Ningún producto coincide con la búsqueda.</p>}

      <div className="fixed inset-x-0 bottom-0 border-t border-marino/15 bg-white px-4 py-3">
        <div className="mx-auto max-w-5xl space-y-2">
          <Mensaje resultado={resultado} />
          <div className="flex items-center gap-3">
            <p className="mr-auto font-medium text-marino">{cuantos === 1 ? "1 elegido" : `${cuantos} elegidos`}</p>
            <Link href={`/eventos/${eventoId}`} className="boton-secundario">Volver</Link>
            <button type="button" onClick={guardar} disabled={guardando || !cambio} className="boton-principal">
              {guardando ? "Guardando…" : modo === "reserva" ? "Guardar lista" : tarde ? "Declarar" : "Confirmar que sale"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
