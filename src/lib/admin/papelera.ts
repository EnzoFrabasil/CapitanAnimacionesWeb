import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

// Papelera de inscriptos: antes de eliminar se guarda una copia completa de
// cada inscripto (filas tal cual, con to_jsonb) y desde Panel → Papelera se
// vuelven a crear con los mismos ids y el mismo número de inscripción. Los ids
// de Postgres no se reusan, así que no chocan con nada nuevo.

/** Días que un inscripto queda en la Papelera antes de borrarse para siempre. */
export const DIAS_PAPELERA = 30;

type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];
type Fila = Record<string, unknown>;

/** Copia guardada de un inscripto (cada parte es la fila de la base como JSON). */
export interface CopiaInscripto {
  inscripcionNino: Fila;
  semanas: Fila[];
  dias: Fila[];
  nino: Fila;
  familia: Fila;
  ninoResponsables: Fila[];
  responsables: Fila[];
  inscripcion: Fila;
}

interface FilaCopia {
  id: number;
  datos: CopiaInscripto;
  nombre: string;
  apellido: string;
  dni: string;
  numero: number;
  temporadaId: number;
}

/** Arma la copia de estos inscriptos (InscripcionNino.id). Se usa dentro de la misma transacción que los borra. */
export function copiarInscriptos(tx: Tx, ids: number[]) {
  return tx.$queryRaw<FilaCopia[]>`
    SELECT
      x.id,
      jsonb_build_object(
        'inscripcionNino', to_jsonb(x),
        'semanas', (SELECT coalesce(jsonb_agg(to_jsonb(s)), '[]'::jsonb) FROM "InscripcionSemana" s WHERE s."inscripcionNinoId" = x.id),
        'dias', (SELECT coalesce(jsonb_agg(to_jsonb(d)), '[]'::jsonb) FROM "InscripcionDia" d WHERE d."inscripcionNinoId" = x.id),
        'nino', to_jsonb(n),
        'familia', to_jsonb(f),
        'ninoResponsables', (SELECT coalesce(jsonb_agg(to_jsonb(nr)), '[]'::jsonb) FROM "NinoResponsable" nr WHERE nr."ninoId" = n.id),
        'responsables', (
          SELECT coalesce(jsonb_agg(to_jsonb(r)), '[]'::jsonb) FROM "Responsable" r
          WHERE r.id = i."responsablePrincipalId"
             OR r.id IN (SELECT nr2."responsableId" FROM "NinoResponsable" nr2 WHERE nr2."ninoId" = n.id)
        ),
        'inscripcion', to_jsonb(i)
      ) AS datos,
      n.nombre, n.apellido, n.dni, i.numero, i."temporadaId"
    FROM "InscripcionNino" x
    JOIN "Nino" n ON n.id = x."ninoId"
    JOIN "Familia" f ON f.id = n."familiaId"
    JOIN "Inscripcion" i ON i.id = x."inscripcionId"
    WHERE x.id = ANY(${ids}::int[])`;
}

/** Guarda en la Papelera la copia de estos inscriptos. Llamar ANTES de borrarlos, en la misma transacción. */
export async function mandarAPapelera(tx: Tx, ids: number[], eliminadoPor: string | null): Promise<void> {
  const copias = await copiarInscriptos(tx, ids);
  if (copias.length === 0) return;
  await tx.papeleraInscripto.createMany({
    data: copias.map((c) => ({
      eliminadoPor,
      temporadaId: c.temporadaId,
      nombre: `${c.nombre} ${c.apellido}`.trim(),
      dni: c.dni,
      inscripcionNumero: c.numero,
      datos: c.datos as unknown as Prisma.InputJsonValue,
    })),
  });
}

/** Días que le quedan en la Papelera antes de borrarse para siempre. */
export function diasQueQuedan(eliminadoEn: Date, ahora: number = Date.now()): number {
  return Math.max(0, DIAS_PAPELERA - Math.floor((ahora - eliminadoEn.getTime()) / (24 * 60 * 60 * 1000)));
}

/** Borra para siempre lo que lleva más de DIAS_PAPELERA días en la Papelera. */
export async function purgarPapelera(): Promise<void> {
  const limite = new Date(Date.now() - DIAS_PAPELERA * 24 * 60 * 60 * 1000);
  await prisma.papeleraInscripto.deleteMany({ where: { eliminadoEn: { lt: limite } } });
}

// ── Restaurar ────────────────────────────────────────────────────────────────

/** Fecha guardada por to_jsonb: "2026-12-11T13:49:00.123" (UTC, sin zona) o "2019-05-01" (solo fecha). */
function fecha(v: unknown): Date | null {
  if (typeof v !== "string" || !v) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return new Date(`${v}T00:00:00Z`);
  return new Date(/[zZ]|[+-]\d{2}:?\d{2}$/.test(v) ? v : `${v}Z`);
}
const num = (v: unknown) => Number(v);
const texto = (v: unknown) => (typeof v === "string" ? v : null);

export class ErrorRestaurar extends Error {}

/** Vuelve a crear un inscripto desde su copia. Devuelve el nombre para el registro. */
export async function restaurarCopia(tx: Tx, copia: CopiaInscripto): Promise<void> {
  const { inscripcionNino: x, nino: n, familia: f, inscripcion: i } = copia;

  if (await tx.inscripcionNino.findUnique({ where: { id: num(x.id) }, select: { id: true } })) {
    throw new ErrorRestaurar("Este inscripto ya está en la lista (¿ya se restauró?).");
  }
  if (!(await tx.temporada.findUnique({ where: { id: num(i.temporadaId) }, select: { id: true } }))) {
    throw new ErrorRestaurar("La temporada de este inscripto ya no existe.");
  }

  // Familia.
  if (!(await tx.familia.findUnique({ where: { id: num(f.id) }, select: { id: true } }))) {
    await tx.familia.create({
      data: {
        id: num(f.id),
        descuentoHermanos: f.descuentoHermanos as never,
        createdAt: fecha(f.createdAt) ?? undefined,
      },
    });
  }

  // Contactos: si ya existe (por id o por el mismo WhatsApp), se usa ese.
  const idContacto = new Map<number, number>();
  for (const r of copia.responsables) {
    const id = num(r.id);
    const existente =
      (await tx.responsable.findUnique({ where: { id }, select: { id: true } })) ??
      (await tx.responsable.findUnique({ where: { whatsapp: String(r.whatsapp) }, select: { id: true } }));
    if (existente) {
      idContacto.set(id, existente.id);
      continue;
    }
    await tx.responsable.create({
      data: {
        id,
        nombre: String(r.nombre),
        apellido: String(r.apellido),
        whatsapp: String(r.whatsapp),
        whatsappAlt: texto(r.whatsappAlt),
        email: texto(r.email),
        dni: texto(r.dni),
        createdAt: fecha(r.createdAt) ?? undefined,
      },
    });
    idContacto.set(id, id);
  }
  const contacto = (v: unknown) => idContacto.get(num(v)) ?? num(v);

  // Niño/a.
  if (!(await tx.nino.findUnique({ where: { id: num(n.id) }, select: { id: true } }))) {
    await tx.nino.create({
      data: {
        id: num(n.id),
        familiaId: num(n.familiaId),
        nombre: String(n.nombre),
        apellido: String(n.apellido),
        dni: String(n.dni),
        fechaNacimiento: fecha(n.fechaNacimiento)!,
        infoAdicional: texto(n.infoAdicional),
        createdAt: fecha(n.createdAt) ?? undefined,
      },
    });
  }
  if (copia.ninoResponsables.length > 0) {
    await tx.ninoResponsable.createMany({
      data: copia.ninoResponsables.map((nr) => ({
        ninoId: num(nr.ninoId),
        responsableId: contacto(nr.responsableId),
        parentesco: String(nr.parentesco),
        esPrincipal: Boolean(nr.esPrincipal),
        orden: num(nr.orden ?? 0),
      })),
      skipDuplicates: true,
    });
  }

  // Inscripción (el formulario): si quedaron hermanos, sigue existiendo.
  if (!(await tx.inscripcion.findUnique({ where: { id: num(i.id) }, select: { id: true } }))) {
    await tx.inscripcion.create({
      data: {
        id: num(i.id),
        numero: num(i.numero),
        temporadaId: num(i.temporadaId),
        familiaId: num(i.familiaId),
        responsablePrincipalId: contacto(i.responsablePrincipalId),
        fechaAlta: fecha(i.fechaAlta) ?? undefined,
        privacidadAceptadaEn: fecha(i.privacidadAceptadaEn),
        privacidadVersion: texto(i.privacidadVersion),
      },
    });
  }

  // El inscripto, con su grupo si todavía existe.
  const grupoId = x.grupoEdadId == null ? null : num(x.grupoEdadId);
  const grupoExiste = grupoId !== null && (await tx.grupoEdad.findUnique({ where: { id: grupoId }, select: { id: true } }));
  await tx.inscripcionNino.create({
    data: {
      id: num(x.id),
      inscripcionId: num(x.inscripcionId),
      ninoId: num(x.ninoId),
      grupoEdadId: grupoExiste ? grupoId : null,
      edadAlInscribir: num(x.edadAlInscribir),
      modalidad: x.modalidad as never,
      estado: x.estado as never,
      posibleDuplicado: Boolean(x.posibleDuplicado),
      notasAdmin: texto(x.notasAdmin),
      precioAcordado: x.precioAcordado == null ? null : num(x.precioAcordado),
      precioConfirmado: x.precioConfirmado == null ? null : num(x.precioConfirmado),
    },
  });

  // Opciones y días elegidos (solo los de opciones que todavía existen).
  const opcionesQueExisten = new Set(
    (
      await tx.semana.findMany({
        where: { id: { in: [...copia.semanas, ...copia.dias].map((s) => num(s.semanaId)) } },
        select: { id: true },
      })
    ).map((s) => s.id),
  );
  const semanas = copia.semanas.filter((s) => opcionesQueExisten.has(num(s.semanaId)));
  if (semanas.length > 0) {
    await tx.inscripcionSemana.createMany({
      data: semanas.map((s) => ({ inscripcionNinoId: num(x.id), semanaId: num(s.semanaId) })),
      skipDuplicates: true,
    });
  }
  const dias = copia.dias.filter((d) => opcionesQueExisten.has(num(d.semanaId)));
  if (dias.length > 0) {
    await tx.inscripcionDia.createMany({
      data: dias.map((d) => ({ inscripcionNinoId: num(x.id), fecha: fecha(d.fecha)!, semanaId: num(d.semanaId) })),
      skipDuplicates: true,
    });
  }
}
