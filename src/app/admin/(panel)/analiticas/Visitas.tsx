import { claseBoton, claseEtiqueta, claseInput, claseTarjeta } from "@/components/admin/estilos";
import { BarrasSimples, ColumnasPorDia, Embudo } from "@/components/admin/Graficos";
import { resumenVisitas } from "@/lib/admin/visitas";
import { formatearFecha } from "@/lib/formato";
import { OPCIONES_PERIODO, nombreCampo, nombreClic, nombreOrigen, nombrePagina, porcentaje, type Periodo } from "@/lib/dominio/visitas";

// Visitas a la web: cuánta gente entra, de dónde viene, hasta dónde llega en el
// formulario y en qué campos se traba. Sin cookies ni datos personales.

function Tarjeta({ titulo, ayuda, children, className = "" }: { titulo: string; ayuda?: string; children: React.ReactNode; className?: string }) {
  const id = `visitas-${titulo.toLowerCase().replace(/\W+/g, "-")}`;
  return (
    <section aria-labelledby={id} className={`${claseTarjeta} ${className}`}>
      <h3 id={id} className="text-sm font-semibold text-marino">
        {titulo}
      </h3>
      {ayuda && <p className="mt-0.5 text-xs text-texto/80">{ayuda}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Numero({ titulo, valor, detalle }: { titulo: string; valor: string | number; detalle: string }) {
  return (
    <div className={claseTarjeta}>
      <p className="text-sm font-semibold text-marino">{titulo}</p>
      <p className="mt-1 text-4xl font-semibold text-marino tabular-nums">{valor}</p>
      <p className="mt-1 text-xs text-texto/80">{detalle}</p>
    </div>
  );
}

function SelectorPeriodo({ periodo, nombreTemporada }: { periodo: Periodo; nombreTemporada: string }) {
  return (
    <form method="get" className="flex flex-wrap items-end gap-3" aria-label="Período de las visitas">
      <div>
        <label htmlFor="periodo" className={claseEtiqueta}>
          Período
        </label>
        <select id="periodo" name="periodo" defaultValue={periodo.clave} className={claseInput}>
          {OPCIONES_PERIODO.map((o) => (
            <option key={o.clave} value={o.clave}>
              {o.clave === "temporada" ? `Temporada: ${nombreTemporada}` : o.nombre}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="desde" className={claseEtiqueta}>
          Desde
        </label>
        <input id="desde" name="desde" type="date" defaultValue={periodo.desde} className={claseInput} />
      </div>
      <div>
        <label htmlFor="hasta" className={claseEtiqueta}>
          Hasta
        </label>
        <input id="hasta" name="hasta" type="date" defaultValue={periodo.hasta} className={claseInput} />
      </div>
      <button type="submit" className={claseBoton.secundario}>
        Ver
      </button>
      <p className="basis-full text-xs text-texto/70">
        Las fechas se usan con «Fechas a elección». Mostrando del {formatearFecha(periodo.desde)} al{" "}
        {formatearFecha(periodo.hasta)}.
      </p>
    </form>
  );
}

export async function Visitas({ periodo, nombreTemporada }: { periodo: Periodo; nombreTemporada: string }) {
  const v = await resumenVisitas(periodo);
  const { embudo } = v;

  return (
    <section aria-labelledby="titulo-visitas" className="space-y-6 border-t border-marino/15 pt-8">
      <div>
        <h2 id="titulo-visitas" className="font-titulo text-2xl font-bold text-marino">
          Visitas a la web
        </h2>
        <p className="mt-1 max-w-3xl text-sm text-texto/90">
          Cuánta gente entra a la página, de dónde llega y cuántos terminan la inscripción. Se cuentan personas por día
          sin cookies ni datos personales: si alguien vuelve otro día, cuenta de nuevo. No se cuentan las visitas de
          quien tiene abierta una sesión del panel, ni los robots.
        </p>
      </div>

      <SelectorPeriodo periodo={periodo} nombreTemporada={nombreTemporada} />

      {v.visitantes === 0 && embudo.envios === 0 ? (
        <p className={`${claseTarjeta} text-sm`}>
          Todavía no hay visitas registradas en este período. Se empiezan a contar desde que se publicó esta función.
        </p>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Numero titulo="Visitantes" valor={v.visitantes} detalle={`${v.paginasVistas} páginas vistas en total`} />
            <Numero
              titulo="Abrieron el formulario"
              valor={embudo.formulario}
              detalle={`${porcentaje(embudo.formulario, embudo.visitantes)}% de los visitantes`}
            />
            <Numero
              titulo="Completaron la inscripción"
              valor={embudo.envios}
              detalle="Personas que enviaron el formulario"
            />
            <Numero
              titulo="Conversión del formulario"
              valor={`${porcentaje(embudo.envios, embudo.formulario)}%`}
              detalle={`De los que abrieron el formulario, terminaron ${embudo.envios} · ${porcentaje(embudo.envios, embudo.visitantes)}% de todos los visitantes`}
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Tarjeta
              titulo="Hasta dónde llegan"
              ayuda="Personas que llegaron a cada etapa del formulario. Donde más se van, conviene revisar ese paso."
            >
              <Embudo
                titulo="Hasta dónde llegan"
                etapas={[
                  { nombre: "Entraron a la web", cantidad: embudo.visitantes },
                  { nombre: "Abrieron el formulario", cantidad: embudo.formulario },
                  { nombre: "Completaron los contactos", cantidad: embudo.contactos },
                  { nombre: "Completaron los chicos", cantidad: embudo.ninos },
                  { nombre: "Enviaron la inscripción", cantidad: embudo.envios },
                ]}
              />
            </Tarjeta>

            <Tarjeta titulo="Visitantes por día">
              <ColumnasPorDia
                titulo="Visitantes por día"
                dias={v.porDia.map((d) => ({ fecha: d.fecha, cantidad: d.visitantes }))}
                unidad={{ singular: "visitante", plural: "visitantes" }}
              />
            </Tarjeta>
          </div>

          <Tarjeta
            titulo="De dónde vienen"
            ayuda="Según la página desde la que llegaron. Los links compartidos por WhatsApp suelen aparecer como «Directo»: para distinguirlos, compartí el link con una etiqueta, por ejemplo …/?origen=whatsapp o …/?origen=folleto."
          >
            {v.origenes.length === 0 ? (
              <p className="text-sm">Sin datos en este período.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <caption className="sr-only">De dónde vienen los visitantes</caption>
                  <thead className="text-xs text-texto/80">
                    <tr>
                      <th scope="col" className="py-1 font-medium">Origen</th>
                      <th scope="col" className="py-1 text-right font-medium">Visitantes</th>
                      <th scope="col" className="py-1 text-right font-medium">Se inscribieron</th>
                      <th scope="col" className="py-1 text-right font-medium">Conversión</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-marino/10">
                    {v.origenes.map((o) => (
                      <tr key={o.origen}>
                        <td className="py-1.5">{nombreOrigen(o.origen)}</td>
                        <td className="py-1.5 text-right tabular-nums">{o.visitantes}</td>
                        <td className="py-1.5 text-right tabular-nums">{o.envios}</td>
                        <td className="py-1.5 text-right tabular-nums">{porcentaje(o.envios, o.visitantes)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Tarjeta>

          <div className="grid gap-6 lg:grid-cols-2">
            <Tarjeta titulo="Clics en WhatsApp y redes" ayuda="Personas que tocaron cada botón (y en qué página).">
              {v.clics.length === 0 ? (
                <p className="text-sm">Nadie tocó estos botones en este período.</p>
              ) : (
                <BarrasSimples
                  titulo="Clics en WhatsApp y redes"
                  columnas={["Botón", "Personas", "Clics"]}
                  filas={v.clics.map((c) => ({
                    nombre: `${nombreClic(c.destino)} (${nombrePagina(c.pagina)})`,
                    cantidad: c.personas,
                    detalle: `${c.clics} ${c.clics === 1 ? "clic" : "clics"}`,
                  }))}
                />
              )}
            </Tarjeta>

            <Tarjeta
              titulo="Campos que más traban"
              ayuda="Personas que quisieron avanzar con ese campo mal o vacío. Solo se guarda el nombre del campo, nunca lo que escribieron."
            >
              {v.errores.length === 0 ? (
                <p className="text-sm">Sin errores en este período.</p>
              ) : (
                <BarrasSimples
                  titulo="Campos que más traban"
                  columnas={["Campo", "Personas", "Veces"]}
                  filas={v.errores.map((e) => ({
                    nombre: nombreCampo(e.campo),
                    cantidad: e.personas,
                    detalle: `${e.veces} ${e.veces === 1 ? "vez" : "veces"}`,
                  }))}
                />
              )}
            </Tarjeta>
          </div>
        </>
      )}
    </section>
  );
}
