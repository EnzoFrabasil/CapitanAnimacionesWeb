"use client";

export function Cantidad({ valor, maximo, nombre, cambiar }: { valor: number; maximo: number; nombre: string; cambiar: (n: number) => void }) {
  const boton = "flex size-11 items-center justify-center rounded-xl border border-marino/30 bg-white text-xl font-semibold text-marino disabled:opacity-35";
  return (
    <div role="group" aria-label={`Cantidad de ${nombre}`} className="flex shrink-0 items-center gap-1">
      <button type="button" aria-label={`Una menos de ${nombre}`} disabled={valor <= 0} onClick={() => cambiar(valor - 1)} className={boton}>−</button>
      <output className="w-8 text-center text-lg font-semibold text-marino tabular-nums">{valor}</output>
      <button type="button" aria-label={`Una más de ${nombre}`} disabled={valor >= maximo} onClick={() => cambiar(valor + 1)} className={boton}>+</button>
    </div>
  );
}
