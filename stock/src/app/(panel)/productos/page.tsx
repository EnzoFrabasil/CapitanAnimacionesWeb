import type { Metadata } from "next";
import Link from "next/link";
import { Foto, Vacio } from "@/componentes/piezas";
import { deposito } from "@/consultas/catalogo";
import { exigirUsuario } from "@/modulos/identidad";

export const metadata: Metadata = { title: "Productos" };

const sinAcentos = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export default async function Productos({ searchParams }: PageProps<"/productos">) {
  const yo = await exigirUsuario();
  const { q, ver } = await searchParams;
  const busqueda = typeof q === "string" ? q.trim() : "";
  const eliminados = ver === "eliminados" && yo.nivel === "ADMINISTRADOR";
  const productos = (await deposito()).filter((p) => p.activo !== eliminados && (busqueda ? sinAcentos(p.nombre).includes(sinAcentos(busqueda)) : eliminados || !p.soloEnCajas));
  const categorias = [...new Set(productos.map((p) => p.categoria))].sort((a, b) => a.localeCompare(b));

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl">{eliminados ? "Productos eliminados" : "Productos"}</h1>
        {yo.nivel === "ADMINISTRADOR" && (
          <div className="flex gap-2">
            <Link href={eliminados ? "/productos" : "/productos?ver=eliminados"} className="boton-secundario">{eliminados ? "Ver los activos" : "Eliminados"}</Link>
            <Link href="/productos/nuevo" className="boton-principal">Nuevo producto</Link>
          </div>
        )}
      </div>
      <form className="mt-4 flex gap-2">
        {eliminados && <input type="hidden" name="ver" value="eliminados" />}
        <input type="search" name="q" aria-label="Buscar producto" placeholder="Buscar, también adentro de las cajas" defaultValue={busqueda} className="campo" />
        <button className="boton-secundario">Buscar</button>
      </form>
      {productos.length === 0 && <div className="mt-6"><Vacio>{busqueda ? `No hay productos que digan "${busqueda}".` : "No hay productos."}</Vacio></div>}
      {categorias.map((c) => (
        <section key={c} className="mt-6">
          <h2 className="mb-2 text-lg">{c}</h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {productos.filter((p) => p.categoria === c).map((p) => (
              <li key={p.id}>
                <Link href={`/productos/${p.id}`} className="tarjeta flex h-full items-center gap-3 hover:border-marino/40">
                  <Foto id={p.fotoId} nombre={p.nombre} />
                  <span className="min-w-0 flex-1">
                    <span className="block leading-snug font-medium text-marino">{p.nombre}</span>
                    <span className="block text-sm">
                      {[
                        `${p.disponible} en depósito`,
                        p.enEvento && `${p.enEvento} en eventos`,
                        p.porLimpiar && `${p.porLimpiar} por limpiar`,
                        p.roto && `${p.roto} fuera de uso`,
                        p.faltante && `${p.faltante} sin aparecer`,
                        p.incompleta && "incompleta",
                      ].filter(Boolean).join(", ")}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
