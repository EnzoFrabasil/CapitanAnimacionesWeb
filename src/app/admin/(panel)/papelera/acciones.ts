"use server";

import { refresh } from "next/cache";
import { ErrorRestaurar, restaurarCopia, type CopiaInscripto } from "@/lib/admin/papelera";
import { exito, fallo, falloPorExcepcion, type ResultadoAccion } from "@/lib/admin/resultado";
import { exigirPermiso } from "@/lib/auth/usuario";
import { prisma } from "@/lib/prisma";
import { registrar } from "@/lib/registro/servidor";

// Restaurar o borrar para siempre un inscripto de la Papelera.

export async function restaurarDePapelera(id: number): Promise<ResultadoAccion> {
  const usuario = await exigirPermiso("inscriptos.borrar");
  const item = await prisma.papeleraInscripto.findUnique({ where: { id } });
  if (!item) return fallo("Ya no está en la Papelera. Recargá la página.");
  try {
    await prisma.$transaction(
      async (tx) => {
        await restaurarCopia(tx, item.datos as unknown as CopiaInscripto);
        await tx.papeleraInscripto.delete({ where: { id } });
      },
      { maxWait: 10_000, timeout: 60_000 },
    );
  } catch (e) {
    if (e instanceof ErrorRestaurar) return fallo(e.message);
    return falloPorExcepcion(e);
  }
  await registrar(
    {
      accion: "inscripto.restaurar",
      entidad: "inscripto",
      detalle: { restaurado: `${item.nombre} (DNI ${item.dni}, insc. N.º ${item.inscripcionNumero})` },
    },
    usuario,
  );
  refresh();
  return exito(`${item.nombre} volvió a la lista de inscriptos.`);
}

export async function borrarDePapelera(id: number): Promise<ResultadoAccion> {
  const usuario = await exigirPermiso("inscriptos.borrar");
  const item = await prisma.papeleraInscripto.findUnique({ where: { id }, select: { nombre: true, dni: true, inscripcionNumero: true } });
  if (!item) return fallo("Ya no está en la Papelera. Recargá la página.");
  await prisma.papeleraInscripto.delete({ where: { id } });
  await registrar(
    {
      accion: "papelera.eliminar",
      entidad: "inscripto",
      detalle: { eliminado: `${item.nombre} (DNI ${item.dni}, insc. N.º ${item.inscripcionNumero})` },
    },
    usuario,
  );
  refresh();
  return exito(`${item.nombre} se borró para siempre.`);
}
