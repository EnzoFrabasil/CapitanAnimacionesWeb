import type { EventoStock } from "@/generated/prisma/client";
import { paraInput } from "@/lib/fechas";

const Campo = ({ nombre, etiqueta, ...resto }: { nombre: string; etiqueta: string } & React.ComponentProps<"input">) => (
  <label className="block">
    <span className="etiqueta">{etiqueta}</span>
    <input name={nombre} className="campo" {...resto} />
  </label>
);

export const CamposEvento = ({ evento }: { evento?: EventoStock }) => (
  <>
    <Campo nombre="nombre" etiqueta="Nombre del evento" placeholder="Cumple de Mateo" required maxLength={120} defaultValue={evento?.nombre} />
    <div className="grid gap-3 sm:grid-cols-2">
      <Campo nombre="inicio" etiqueta="Empieza" type="datetime-local" required defaultValue={evento && paraInput(evento.inicio)} />
      <Campo nombre="fin" etiqueta="Termina" type="datetime-local" required defaultValue={evento && paraInput(evento.fin)} />
    </div>
    <p className="text-sm">Contá también el tiempo de viaje, armado y desarme.</p>
    <Campo nombre="cliente" etiqueta="Cliente (opcional)" maxLength={120} defaultValue={evento?.cliente ?? ""} />
    <Campo nombre="direccion" etiqueta="Dirección (opcional)" maxLength={200} defaultValue={evento?.direccion ?? ""} />
  </>
);
