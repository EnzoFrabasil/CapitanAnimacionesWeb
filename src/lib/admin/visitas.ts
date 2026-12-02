import "server-only";
import { fechaAIso, hoyEnArgentina } from "@/lib/dominio/fechas";
import { diasEntre, rangoDeTemporada, type Periodo } from "@/lib/dominio/visitas";
import { prisma } from "@/lib/prisma";

// Consultas de las visitas a la web para el panel de analíticas.
// Se cuentan visitantes (códigos anónimos del día), no clics ni recargas.

export interface ResumenVisitas {
  /** Visitantes únicos que abrieron alguna página (sumados día por día). */
  visitantes: number;
  /** Páginas abiertas en total (incluye recargas y volver a entrar). */
  paginasVistas: number;
  embudo: { visitantes: number; formulario: number; contactos: number; ninos: number; envios: number };
  porDia: { fecha: string; visitantes: number; envios: number }[];
  origenes: { origen: string; visitantes: number; envios: number }[];
  clics: { destino: string; pagina: string; clics: number; personas: number }[];
  errores: { campo: string; personas: number; veces: number }[];
}

const n = (v: bigint | number | null) => Number(v ?? 0);

/** Fechas que abarca la temporada elegida (desde que se creó hasta que se creó la siguiente). */
export async function rangoVisitasDeTemporada(temporada: { id: number; createdAt: Date }) {
  const siguiente = await prisma.temporada.findFirst({
    where: { createdAt: { gt: temporada.createdAt } },
    orderBy: { createdAt: "asc" },
    select: { createdAt: true },
  });
  const dia = (d: Date) => fechaAIso(hoyEnArgentina(d));
  return rangoDeTemporada(dia(temporada.createdAt), siguiente ? dia(siguiente.createdAt) : null, dia(new Date()));
}

export async function resumenVisitas({ desde, hasta }: Periodo): Promise<ResumenVisitas> {
  const [totales, porDia, origenes, clics, errores] = await Promise.all([
    prisma.$queryRaw<
      {
        visitantes: bigint;
        paginas: bigint;
        formulario: bigint;
        contactos: bigint;
        ninos: bigint;
        envios: bigint;
      }[]
    >`
      SELECT
        count(DISTINCT "visitante") FILTER (WHERE "tipo" = 'visita') AS visitantes,
        count(*) FILTER (WHERE "tipo" = 'visita') AS paginas,
        count(DISTINCT "visitante") FILTER (WHERE "tipo" = 'formulario') AS formulario,
        count(DISTINCT "visitante") FILTER (WHERE "tipo" = 'paso' AND "detalle" = 'contactos') AS contactos,
        count(DISTINCT "visitante") FILTER (WHERE "tipo" = 'paso' AND "detalle" = 'ninos') AS ninos,
        count(DISTINCT "visitante") FILTER (WHERE "tipo" = 'envio') AS envios
      FROM "Evento"
      WHERE "dia" BETWEEN ${desde}::date AND ${hasta}::date`,

    prisma.$queryRaw<{ dia: string; visitantes: bigint; envios: bigint }[]>`
      SELECT
        to_char("dia", 'YYYY-MM-DD') AS dia,
        count(DISTINCT "visitante") FILTER (WHERE "tipo" = 'visita') AS visitantes,
        count(DISTINCT "visitante") FILTER (WHERE "tipo" = 'envio') AS envios
      FROM "Evento"
      WHERE "dia" BETWEEN ${desde}::date AND ${hasta}::date
      GROUP BY "dia"`,

    // Origen de cada visitante: el de su primera llegada desde afuera ese día.
    prisma.$queryRaw<{ origen: string; visitantes: bigint; envios: bigint }[]>`
      WITH visitantes AS (
        SELECT "visitante", (array_agg("origen" ORDER BY "fecha") FILTER (WHERE "origen" IS NOT NULL))[1] AS origen
        FROM "Evento"
        WHERE "tipo" = 'visita' AND "dia" BETWEEN ${desde}::date AND ${hasta}::date
        GROUP BY "visitante"
      ),
      enviaron AS (
        SELECT DISTINCT "visitante"
        FROM "Evento"
        WHERE "tipo" = 'envio' AND "dia" BETWEEN ${desde}::date AND ${hasta}::date
      )
      SELECT coalesce(v.origen, 'directo') AS origen, count(*) AS visitantes, count(e."visitante") AS envios
      FROM visitantes v LEFT JOIN enviaron e ON e."visitante" = v."visitante"
      GROUP BY 1
      ORDER BY 2 DESC, 1`,

    prisma.$queryRaw<{ destino: string; pagina: string; clics: bigint; personas: bigint }[]>`
      SELECT "detalle" AS destino, coalesce("pagina", '') AS pagina, count(*) AS clics, count(DISTINCT "visitante") AS personas
      FROM "Evento"
      WHERE "tipo" = 'clic' AND "dia" BETWEEN ${desde}::date AND ${hasta}::date
      GROUP BY 1, 2
      ORDER BY 4 DESC, 3 DESC`,

    prisma.$queryRaw<{ campo: string; personas: bigint; veces: bigint }[]>`
      SELECT "detalle" AS campo, count(DISTINCT "visitante") AS personas, count(*) AS veces
      FROM "Evento"
      WHERE "tipo" = 'error' AND "dia" BETWEEN ${desde}::date AND ${hasta}::date
      GROUP BY 1
      ORDER BY 2 DESC, 3 DESC
      LIMIT 10`,
  ]);

  const t = totales[0];
  const delDia = new Map(porDia.map((d) => [d.dia, d]));

  return {
    visitantes: n(t?.visitantes),
    paginasVistas: n(t?.paginas),
    embudo: {
      visitantes: n(t?.visitantes),
      formulario: n(t?.formulario),
      contactos: n(t?.contactos),
      ninos: n(t?.ninos),
      envios: n(t?.envios),
    },
    porDia: diasEntre(desde, hasta).map((fecha) => ({
      fecha,
      visitantes: n(delDia.get(fecha)?.visitantes ?? 0),
      envios: n(delDia.get(fecha)?.envios ?? 0),
    })),
    origenes: origenes.map((o) => ({ origen: o.origen, visitantes: n(o.visitantes), envios: n(o.envios) })),
    clics: clics.map((c) => ({ destino: c.destino, pagina: c.pagina, clics: n(c.clics), personas: n(c.personas) })),
    errores: errores.map((e) => ({ campo: e.campo, personas: n(e.personas), veces: n(e.veces) })),
  };
}
