// Prepara stock por primera vez (npm run db:inventario -- --usuario email):
//   1. Crea el rol "Solo stock" en la web, si no existe, y define quién puede qué.
//   2. Carga el inventario real a nombre de ese usuario.
import { conectar } from "../src/lib/base";
import { cargarInventario } from "./cargarInventario";

async function main() {
  const indice = process.argv.indexOf("--usuario");
  const email = indice > -1 ? process.argv[indice + 1]?.trim().toLowerCase() : undefined;
  if (!email) throw new Error("Decí a nombre de quién se carga: npm run db:inventario -- --usuario tu@email.com");

  const { stock, identidad } = conectar(process.env.DIRECT_URL);
  const usuario = await identidad.usuario.findUnique({ where: { email }, include: { rol: true } });
  if (!usuario?.activo) throw new Error(`No hay un usuario activo con el email ${email}.`);
  if (!usuario.rol.esTotal) throw new Error("Tiene que ser un usuario con acceso total.");

  const empleado = await identidad.rol.upsert({ where: { clave: "empleado" }, create: { clave: "empleado", nombre: "Solo stock" }, update: {} });
  const administrador = await identidad.rol.findUnique({ where: { clave: "administrador" } });
  await stock.accesoRol.createMany({
    data: [
      { rolId: empleado.id, nivel: "EMPLEADO" },
      ...(administrador ? [{ rolId: administrador.id, nivel: "ADMINISTRADOR" as const }] : []),
    ],
    skipDuplicates: true,
  });
  const resumen = await cargarInventario(stock, usuario);
  console.log(`Listo: ${resumen.productos} productos, ${resumen.unidades} unidades.`);
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error("No se pudo cargar el inventario:", e instanceof Error ? e.message : e);
    process.exit(1);
  });
