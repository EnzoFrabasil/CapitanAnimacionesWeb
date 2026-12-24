import type { Metadata } from "next";
import Link from "next/link";
import { Vacio } from "@/componentes/piezas";
import { quienes } from "@/consultas/evento";
import { describir, detalles } from "@/consultas/registro";
import { identidad } from "@/lib/base";
import { deInput, fechaYHora } from "@/lib/fechas";
import { exigirAdministrador } from "@/modulos/identidad";

export const metadata: Metadata = { title: "Registro" };

const POR_PAGINA = 50;

export default async function Registro({ searchParams }: PageProps<"/registro">) {
  await exigirAdministrador();
  const q = await searchParams;
  const uno = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
  const usuario = /^\d{1,9}$/.test(uno(q.usuario)) ? Number(q.usuario) : undefined;
  const dia = deInput(`${uno(q.dia)}T00:00`);
  const pagina = Math.max(1, Math.min(10_000, Number.parseInt(uno(q.pagina)) || 1));
  const where = {
    accion: { startsWith: "stock." },
    ...(usuario ? { usuarioId: usuario } : {}),
    ...(dia ? { fecha: { gte: dia, lt: new Date(dia.getTime() + 86_400_000) } } : {}),
  };
  const [filas, total, personas] = await Promise.all([
    identidad.registro.findMany({ where, orderBy: { id: "desc" }, take: POR_PAGINA, skip: (pagina - 1) * POR_PAGINA }),
    identidad.registro.count({ where }),
    identidad.registro.groupBy({ by: ["usuarioId"], where: { accion: { startsWith: "stock." }, usuarioId: { not: null } } }),
  ]);
  const nombre = await quienes(personas.map((p) => p.usuarioId));
  const ir = (p: number) => `/registro?${new URLSearchParams({ ...(usuario ? { usuario: String(usuario) } : {}), ...(dia ? { dia: uno(q.dia) } : {}), pagina: String(p) })}`;

  return (
    <>
      <h1 className="text-3xl">Registro</h1>
      <p className="mt-1">Todo lo que hizo cada persona. Nadie lo puede cambiar desde la aplicación.</p>
      <form className="mt-4 flex flex-wrap items-end gap-3">
        <label><span className="etiqueta">Persona</span>
          <select name="usuario" defaultValue={usuario ?? ""} className="campo">
            <option value="">Todas</option>
            {personas.map((p) => <option key={p.usuarioId} value={p.usuarioId!}>{nombre(p.usuarioId)}</option>)}
          </select>
        </label>
        <label><span className="etiqueta">Día</span><input type="date" name="dia" defaultValue={uno(q.dia)} className="campo" /></label>
        <button className="boton-secundario">Filtrar</button>
      </form>
      {filas.length === 0 && <div className="mt-6"><Vacio>No hay nada registrado con ese filtro.</Vacio></div>}
      <ol className="mt-5 space-y-3">
        {filas.map((f) => (
          <li key={f.id} className="tarjeta">
            <p><strong className="font-semibold text-marino">{f.usuarioId ? nombre(f.usuarioId) : f.usuarioEmail}</strong> {describir(f.accion)} <span className="text-sm whitespace-nowrap">{fechaYHora(f.fecha)}</span></p>
            <dl className="mt-1 text-sm">
              {detalles(f.detalle).map((d) => <div key={d.etiqueta}><dt className="inline font-medium">{d.etiqueta}: </dt><dd className="inline break-words">{d.valor}</dd></div>)}
            </dl>
            {f.entidad === "evento" && <Link href={`/eventos/${f.entidadId}`} className="text-sm font-medium text-marino underline">Ver evento</Link>}
            {f.entidad === "producto" && <Link href={`/productos/${f.entidadId}`} className="text-sm font-medium text-marino underline">Ver producto</Link>}
          </li>
        ))}
      </ol>
      {total > POR_PAGINA && (
        <nav aria-label="Páginas" className="mt-5 flex items-center justify-between">
          {pagina > 1 ? <Link href={ir(pagina - 1)} className="boton-secundario">Más nuevos</Link> : <span />}
          <span className="text-sm">Página {pagina} de {Math.ceil(total / POR_PAGINA)}</span>
          {pagina * POR_PAGINA < total ? <Link href={ir(pagina + 1)} className="boton-secundario">Más viejos</Link> : <span />}
        </nav>
      )}
    </>
  );
}
