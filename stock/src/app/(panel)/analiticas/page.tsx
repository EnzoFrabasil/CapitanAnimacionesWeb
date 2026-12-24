import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { analiticas } from "@/consultas/analiticas";
import { exigirAdministrador } from "@/modulos/identidad";

export const metadata: Metadata = { title: "Analíticas" };

const PERIODOS = [
  { valor: "30", nombre: "Últimos 30 días" },
  { valor: "90", nombre: "Últimos 3 meses" },
  { valor: "365", nombre: "Último año" },
  { valor: "todo", nombre: "Todo" },
];
const A_LA_VISTA = 10;

const Producto = ({ id, nombre }: { id: number; nombre: string }) => (
  <Link href={`/productos/${id}`} className="font-medium text-marino hover:underline">{nombre}</Link>
);

const Seccion = ({ titulo, ayuda, vacio, children }: { titulo: string; ayuda: string; vacio: string | false; children: ReactNode }) => (
  <section className="tarjeta">
    <h2 className="text-xl">{titulo}</h2>
    <p className="mb-4 text-sm">{ayuda}</p>
    {vacio ? <p className="text-marino/75">{vacio}</p> : children}
  </section>
);

type Usado = { productoId: number; nombre: string; eventos: number; unidades: number };
const Barras = ({ filas, maximo }: { filas: Usado[]; maximo: number }) => (
  <ol className="space-y-3">
    {filas.map((f) => (
      <li key={f.productoId} title={`${f.nombre}: ${f.eventos} eventos, ${f.unidades} unidades en total`}>
        <div className="flex justify-between gap-3 text-sm">
          <Producto id={f.productoId} nombre={f.nombre} />
          <span className="shrink-0 tabular-nums">{f.eventos === 1 ? "1 evento" : `${f.eventos} eventos`}</span>
        </div>
        <div aria-hidden className="mt-1 h-2.5 rounded-r-[4px] bg-azul" style={{ width: `${Math.max(1, (f.eventos / maximo) * 100)}%` }} />
      </li>
    ))}
  </ol>
);

const Numero = ({ children }: { children: ReactNode }) => <td className="py-2 pl-3 text-right tabular-nums">{children}</td>;
const Tabla = ({ columnas, children }: { columnas: string[]; children: ReactNode }) => (
  <div className="overflow-x-auto">
    <table className="w-full text-sm">
      <thead>
        <tr className="border-b border-marino/20 text-marino">
          {columnas.map((c, i) => <th key={c} scope="col" className={`py-2 font-medium ${i === 0 ? "text-left" : "pl-3 text-right"}`}>{c}</th>)}
        </tr>
      </thead>
      <tbody className="divide-y divide-marino/10">{children}</tbody>
    </table>
  </div>
);

export default async function Analiticas({ searchParams }: PageProps<"/analiticas">) {
  await exigirAdministrador();
  const q = await searchParams;
  const periodo = PERIODOS.find((p) => p.valor === q.periodo) ?? PERIODOS[1];
  const categoria = typeof q.categoria === "string" && q.categoria ? q.categoria : null;
  const d = await analiticas(periodo.valor === "todo" ? null : Number(periodo.valor), categoria);
  const maximo = d.masUsados[0]?.eventos ?? 1;
  const hoy = [
    { nombre: "En el depósito", valor: d.hoy.disponible },
    { nombre: "En eventos", valor: d.hoy.enEvento },
    { nombre: "Por limpiar", valor: d.hoy.porLimpiar },
    { nombre: "Fuera de uso", valor: d.hoy.roto },
    { nombre: "Sin aparecer", valor: d.hoy.faltante },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-3xl">Analíticas</h1>
      <form className="flex flex-wrap items-end gap-3">
        <label><span className="etiqueta">Período</span>
          <select name="periodo" defaultValue={periodo.valor} className="campo">{PERIODOS.map((p) => <option key={p.valor} value={p.valor}>{p.nombre}</option>)}</select>
        </label>
        <label><span className="etiqueta">Categoría</span>
          <select name="categoria" defaultValue={categoria ?? ""} className="campo"><option value="">Todas</option>{d.categorias.map((c) => <option key={c}>{c}</option>)}</select>
        </label>
        <button className="boton-secundario">Ver</button>
      </form>

      <section>
        <h2 className="mb-2 text-xl">Cómo está todo hoy</h2>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {hoy.map((t) => (
            <div key={t.nombre} className="tarjeta flex flex-col-reverse justify-end">
              <dt className="text-sm">{t.nombre}</dt>
              <dd className="font-titulo text-3xl font-semibold text-marino">{t.valor}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-2 text-sm">Unidades, contando lo que está adentro de las cajas. No depende del período.</p>
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Seccion titulo="Lo que más se usa" ayuda={`En cuántos eventos se llevó cada cosa. Hubo ${d.eventos === 1 ? "1 evento" : `${d.eventos} eventos`} con salida.`} vacio={d.masUsados.length === 0 && "Todavía no salió nada en este período."}>
          <Barras filas={d.masUsados.slice(0, A_LA_VISTA)} maximo={maximo} />
          {d.masUsados.length > A_LA_VISTA && (
            <details className="mt-4">
              <summary className="py-1 text-sm font-medium text-marino">Ver los {d.masUsados.length - A_LA_VISTA} que siguen</summary>
              <div className="mt-3"><Barras filas={d.masUsados.slice(A_LA_VISTA)} maximo={maximo} /></div>
            </details>
          )}
        </Seccion>

        <Seccion titulo="Conviene tener más" ayuda="Días en que varios eventos usaron, entre todos, todo lo que hay de ese producto." vacio={d.alLimite.length === 0 && "Ningún producto quedó justo en este período."}>
          <Tabla columnas={["Producto", "Días", "Hay"]}>
            {d.alLimite.map((p) => <tr key={p.id}><td className="py-2"><Producto {...p} /></td><Numero>{p.dias}</Numero><Numero>{p.hay}</Numero></tr>)}
          </Tabla>
        </Seccion>

        <Seccion titulo="Lo que se pierde o se rompe" ayuda="Unidades. “No apareció” incluye lo que después se encontró." vacio={d.problemas.length === 0 && "Nada se perdió ni se rompió en este período."}>
          <Tabla columnas={["Producto", "No apareció", "Perdido", "Roto"]}>
            {d.problemas.map((p) => <tr key={p.productoId}><td className="py-2"><Producto id={p.productoId} nombre={p.nombre} /></td><Numero>{p.noAparecio}</Numero><Numero>{p.perdido}</Numero><Numero>{p.roto}</Numero></tr>)}
          </Tabla>
        </Seccion>

        <Seccion titulo="Insumos que se gastan" ayuda="Primero, los que menos quedan." vacio={d.insumos.length === 0 && "No se gastó ningún insumo en este período."}>
          <Tabla columnas={["Insumo", "Se gastaron", "Quedan"]}>
            {d.insumos.map((p) => <tr key={p.id}><td className="py-2"><Producto {...p} /></td><Numero>{p.gastado}</Numero><Numero>{p.quedan}</Numero></tr>)}
          </Tabla>
        </Seccion>

        <div className="lg:col-span-2">
          <Seccion titulo="Lo que no se usó" ayuda="No salió a ningún evento en este período." vacio={d.sinUso.length === 0 && "Todo se usó al menos una vez."}>
            <ul className="gap-x-6 sm:columns-2 lg:columns-3">
              {d.sinUso.map((p) => <li key={p.id} className="py-1 text-sm"><Producto {...p} /></li>)}
            </ul>
          </Seccion>
        </div>
      </div>
    </div>
  );
}
