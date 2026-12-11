// Prueba temporal (GitHub Actions): elimina un inscripto como el panel, lo
// restaura desde la Papelera y verifica que quede idéntico.
import { prisma } from "../src/lib/prisma";
import { copiarInscriptos, mandarAPapelera, restaurarCopia, type CopiaInscripto } from "../src/lib/admin/papelera";

const ordenar = (v: unknown): unknown =>
  Array.isArray(v)
    ? v.map(ordenar).sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)))
    : v && typeof v === "object"
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)).map(([k, x]) => [k, ordenar(x)]))
      : v;

async function borrarComoElPanel(ids: number[]) {
  await prisma.$transaction(async (tx) => {
    const filas = await tx.inscripcionNino.findMany({
      where: { id: { in: ids } },
      select: { id: true, inscripcionId: true, nino: { select: { id: true, familiaId: true, responsables: { select: { responsableId: true } } } } },
    });
    await mandarAPapelera(tx, filas.map((f) => f.id), "prueba@ci");
    const u = (v: number[]) => [...new Set(v)];
    const ninos = u(filas.map((f) => f.nino.id));
    const inscripciones = u(filas.map((f) => f.inscripcionId));
    const familias = u(filas.map((f) => f.nino.familiaId));
    const responsables = u(filas.flatMap((f) => f.nino.responsables.map((r) => r.responsableId)));
    await tx.inscripcionNino.deleteMany({ where: { id: { in: ids } } });
    await tx.nino.deleteMany({ where: { id: { in: ninos }, inscripciones: { none: {} } } });
    await tx.inscripcion.deleteMany({ where: { id: { in: inscripciones }, ninos: { none: {} } } });
    await tx.responsable.deleteMany({ where: { id: { in: responsables }, ninos: { none: {} }, inscripcionesPrincipal: { none: {} } } });
    await tx.familia.deleteMany({ where: { id: { in: familias }, ninos: { none: {} }, inscripciones: { none: {} } } });
  });
}

async function probar(descripcion: string, ids: number[]) {
  const antes = ordenar(await prisma.$transaction((tx) => copiarInscriptos(tx, ids)));
  const totalAntes = await prisma.inscripcionNino.count();
  await borrarComoElPanel(ids);
  const totalBorrado = await prisma.inscripcionNino.count();
  const enPapelera = await prisma.papeleraInscripto.findMany({ orderBy: { id: "desc" }, take: ids.length });
  for (const item of enPapelera) {
    await prisma.$transaction(async (tx) => {
      await restaurarCopia(tx, item.datos as unknown as CopiaInscripto);
      await tx.papeleraInscripto.delete({ where: { id: item.id } });
    });
  }
  const despues = ordenar(await prisma.$transaction((tx) => copiarInscriptos(tx, ids)));
  const iguales = JSON.stringify(antes) === JSON.stringify(despues);
  console.log(`${iguales ? "OK  " : "FALLA"} ${descripcion}: inscriptos ${totalAntes} → ${totalBorrado} → ${await prisma.inscripcionNino.count()}`);
  if (!iguales) {
    console.log("ANTES", JSON.stringify(antes, null, 1).slice(0, 3000));
    console.log("DESPUES", JSON.stringify(despues, null, 1).slice(0, 3000));
    process.exitCode = 1;
  }
}

async function main() {
  // Un hermano solo (la inscripción sigue con el otro) y una inscripción entera.
  const conHermanos = await prisma.inscripcion.findFirst({ where: { ninos: { some: {} } }, include: { ninos: true }, orderBy: { id: "asc" } });
  const varios = await prisma.inscripcion.findMany({ include: { ninos: { include: { semanas: true, dias: true } } } });
  const conDias = varios.flatMap((i) => i.ninos).find((n) => n.dias.length > 0);
  const familiaGrande = varios.find((i) => i.ninos.length > 1);
  console.log(`inscripciones: ${varios.length}, con días: ${!!conDias}, con hermanos: ${!!familiaGrande}`);

  await probar("un inscripto con opciones", [conHermanos!.ninos[0].id]);
  if (conDias) await probar("un inscripto por días", [conDias.id]);
  if (familiaGrande) {
    await probar("un hermano de una familia de varios", [familiaGrande.ninos[1].id]);
    await probar("toda la inscripción (todos los hermanos)", familiaGrande.ninos.map((n) => n.id));
  }
  // Restaurar dos veces el mismo tiene que avisar, no duplicar.
  const uno = conHermanos!.ninos[0].id;
  await borrarComoElPanel([uno]);
  const item = (await prisma.papeleraInscripto.findFirst({ orderBy: { id: "desc" } }))!;
  await prisma.$transaction((tx) => restaurarCopia(tx, item.datos as unknown as CopiaInscripto));
  try {
    await prisma.$transaction((tx) => restaurarCopia(tx, item.datos as unknown as CopiaInscripto));
    console.log("FALLA restaurar dos veces no avisó");
    process.exitCode = 1;
  } catch (e) {
    console.log(`OK   restaurar dos veces avisa: ${(e as Error).message}`);
  }
}

main().finally(() => prisma.$disconnect());
