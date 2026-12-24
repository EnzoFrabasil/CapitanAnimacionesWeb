import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CamposProducto } from "@/componentes/CamposProducto";
import { ElegirFoto } from "@/componentes/ElegirFoto";
import { ConMotivo, FormAccion } from "@/componentes/FormAccion";
import { Foto } from "@/componentes/piezas";
import type { Ubicacion } from "@/generated/prisma/enums";
import { stock } from "@/lib/base";
import { exigirUsuario } from "@/modulos/identidad";
import { existencias } from "@/modulos/movimientos";
import { agregarPieza, ajustar, cambiarActivo, editarProducto, guardarFoto, quitarFoto, resolverRoto, sacarPieza, yaEstaListo } from "../acciones";

export const metadata: Metadata = { title: "Producto" };

const LUGAR: Partial<Record<Ubicacion, string>> = { DISPONIBLE: "En el depósito", EN_EVENTO: "En eventos", POR_LIMPIAR: "Por limpiar o secar", FUERA_DE_USO: "Fuera de uso", FALTANTE: "No aparece" };

const CampoCantidad = () => (
  <label className="block">
    <span className="etiqueta">Cantidad</span>
    <input name="cantidad" type="number" inputMode="numeric" min={1} max={9999} defaultValue={1} required className="campo max-w-28" />
  </label>
);

export default async function PaginaProducto({ params }: PageProps<"/productos/[id]">) {
  const yo = await exigirUsuario();
  const { id: crudo } = await params;
  if (!/^\d{1,9}$/.test(crudo)) notFound();
  const id = Number(crudo);
  const [producto, hay, categorias] = await Promise.all([
    stock.producto.findUnique({ where: { id }, include: { categoria: true, contenido: { include: { contenido: true }, orderBy: { contenido: { nombre: "asc" } } }, dentroDe: { include: { contenedor: true } } } }),
    existencias(stock),
    stock.categoria.findMany({ orderBy: { nombre: "asc" } }),
  ]);
  if (!producto) notFound();
  const esAdmin = yo.nivel === "ADMINISTRADOR";
  const cajas = new Map(producto.dentroDe.map((d) => [d.contenedorId, d.contenedor.nombre]));
  const suyas = hay.filter((e) => e.productoId === id && e.ubicacion !== "BAJA");
  const lugares = [null, ...new Set(suyas.map((e) => e.contenedorId).filter((c) => c !== null))].filter((c) => c === null ? suyas.some((e) => e.contenedorId === null) || cajas.size === 0 : true);
  const adentro = (contenidoId: number, ...en: Ubicacion[]) => hay.filter((e) => e.productoId === contenidoId && e.contenedorId === id && en.includes(e.ubicacion)).reduce((s, e) => s + e.cantidad, 0);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start gap-5">
        <Foto id={producto.fotoId} nombre={producto.nombre} clase="size-36" />
        <div className="min-w-60 flex-1">
          <Link href="/productos" className="text-sm font-medium text-marino underline">Productos</Link>
          <h1 className="mt-1 text-3xl">{producto.nombre}</h1>
          <p>{producto.categoria.nombre}{producto.consumible && ", se gasta con el uso"}</p>
          {producto.descripcion && <p className="mt-1">{producto.descripcion}</p>}
          {!producto.activo && <p className="mt-2 font-medium text-rojo">Eliminado: no se puede elegir para un evento.</p>}
        </div>
      </div>

      <section>
        <h2 className="mb-2 text-xl">Dónde está</h2>
        <div className="space-y-3">
          {lugares.map((caja) => {
            const filas = suyas.filter((e) => e.contenedorId === caja);
            return (
              <div key={caja ?? 0} className="tarjeta">
                {caja !== null && <h3 className="mb-1"><Link href={`/productos/${caja}`} className="underline">{cajas.get(caja) ?? "Otra caja"}</Link></h3>}
                {filas.length === 0 && <p>No hay ninguno.</p>}
                <ul className="space-y-2">
                  {filas.map((e) => {
                    const pieza = { productoId: id, contenedorId: caja, cantidad: e.cantidad };
                    return (
                      <li key={e.ubicacion}>
                        <p className={e.cantidad < 0 ? "font-medium text-rojo" : ""}><strong className="text-marino tabular-nums">{e.cantidad}</strong> {LUGAR[e.ubicacion]}{e.cantidad < 0 && ": las cuentas no dan, revisalo"}</p>
                        {e.ubicacion === "POR_LIMPIAR" && <div className="mt-1"><FormAccion accion={yaEstaListo.bind(null, pieza)} boton="Ya está limpio y seco" clase="boton-secundario" /></div>}
                        {e.ubicacion === "FUERA_DE_USO" && esAdmin && (
                          <div className="mt-1 flex flex-wrap gap-2">
                            <ConMotivo accion={resolverRoto.bind(null, pieza, true)} abrir="Se arregló" boton="Vuelve a estar disponible" etiqueta="¿Qué se le hizo?" />
                            <ConMotivo accion={resolverRoto.bind(null, pieza, false)} abrir="Descartar" boton="Dar de baja" etiqueta="¿Por qué se descarta?" clase="boton-peligro" />
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
                {esAdmin && producto.activo && (
                  <div className="mt-3 flex flex-wrap gap-2 border-t border-marino/10 pt-3">
                    <ConMotivo accion={ajustar.bind(null, id, caja, 1)} abrir="Sumar" boton="Sumar al depósito" etiqueta="¿De dónde salen?"><CampoCantidad /></ConMotivo>
                    <ConMotivo accion={ajustar.bind(null, id, caja, -1)} abrir="Restar" boton="Dar de baja" etiqueta="¿Por qué se restan?" clase="boton-peligro"><CampoCantidad /></ConMotivo>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {producto.contenido.length > 0 && (
        <section>
          <h2 className="mb-2 text-xl">Qué tiene adentro</h2>
          <ul className="tarjeta divide-y divide-marino/10 py-1">
            {producto.contenido.map((c) => {
              const tiene = adentro(c.contenidoId, "DISPONIBLE", "EN_EVENTO");
              return (
                <li key={c.contenidoId} className="flex items-center gap-3 py-2">
                  <Foto id={c.contenido.fotoId} nombre={c.contenido.nombre} clase="size-10" />
                  <p className="flex-1"><Link href={`/productos/${c.contenidoId}`} className="font-medium text-marino hover:underline">{c.contenido.nombre}</Link></p>
                  <p className={`text-sm ${tiene < c.cantidad ? "font-semibold text-rojo" : ""}`}>{tiene < c.cantidad ? `Tiene ${tiene} de ${c.cantidad}` : tiene}</p>
                  {esAdmin && <FormAccion accion={sacarPieza.bind(null, id, c.contenidoId)} boton="Sacar" clase="min-h-11 px-2 text-sm font-medium text-rojo underline" />}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {esAdmin && (
        <section className="grid items-start gap-4 lg:grid-cols-2">
          <details className="tarjeta" open={producto.contenido.length > 0}>
            <summary className="font-titulo text-lg font-semibold text-marino">Agregar algo adentro</summary>
            <FormAccion accion={agregarPieza.bind(null, id)} boton="Agregar a la caja" className="mt-3 space-y-3">
              <label className="block"><span className="etiqueta">Producto</span><input name="nombre" required maxLength={120} className="campo" /></label>
              <CampoCantidad />
              <label className="block">
                <span className="etiqueta">¿De dónde sale?</span>
                <select name="origen" className="campo"><option value="nuevo">Es nuevo, no estaba en el sistema</option><option value="suelto">De lo que está suelto en el depósito</option></select>
              </label>
            </FormAccion>
          </details>
          <details className="tarjeta" open={!producto.fotoId}>
            <summary className="font-titulo text-lg font-semibold text-marino">Foto de referencia</summary>
            <FormAccion key={producto.fotoId} accion={guardarFoto.bind(null, id)} boton="Guardar foto" className="mt-3 space-y-3"><ElegirFoto etiqueta="Elegir o sacar una foto" /></FormAccion>
            {producto.fotoId && <div className="mt-3"><FormAccion accion={quitarFoto.bind(null, id)} boton="Quitar la foto" clase="boton-peligro" /></div>}
          </details>
          <details className="tarjeta">
            <summary className="font-titulo text-lg font-semibold text-marino">Editar datos</summary>
            <FormAccion accion={editarProducto.bind(null, id)} boton="Guardar cambios" className="mt-3 space-y-3">
              <CamposProducto categorias={categorias.map((c) => c.nombre)} producto={{ ...producto, categoria: producto.categoria.nombre }} />
            </FormAccion>
          </details>
          <details className="tarjeta">
            <summary className="font-titulo text-lg font-semibold text-marino">{producto.activo ? "Eliminar producto" : "Recuperar producto"}</summary>
            <p className="my-3 text-sm">{producto.activo ? "Deja de aparecer para elegir. Su historial no se borra y lo podés recuperar." : "Vuelve a aparecer para elegir."}</p>
            <FormAccion accion={cambiarActivo.bind(null, id, !producto.activo)} boton={producto.activo ? "Eliminar" : "Recuperar"} clase={producto.activo ? "boton-peligro" : "boton-secundario"} />
          </details>
        </section>
      )}
    </div>
  );
}
