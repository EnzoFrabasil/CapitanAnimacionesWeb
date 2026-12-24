// Prepara stock por primera vez (npm run db:inventario -- --usuario email):
//   1. Crea los roles de stock en la web, si no existen, y define quién puede qué.
//   2. Carga el inventario real a nombre de ese usuario.
import { conectar } from "../src/lib/base";
import { ROLES_DE_STOCK } from "../src/modulos/identidad/roles";
import { cargarInventario } from "./cargarInventario";

async function main() {
  const indice = process.argv.indexOf("--usuario");
  const email = indice > -1 ? process.argv[indice + 1]?.trim().toLowerCase() : undefined;
  if (!email) throw new Error("Decí a nombre de quién se carga: npm run db:inventario -- --usuario tu@email.com");

  const { stock, identidad } = conectar(process.env.DIRECT_URL);
  const usuario = await identidad.usuario.findUnique({ where: { email }, include: { rol: true } });
  if (!usuario?.activo) throw new Error(`No hay un usuario activo con el email ${email}.`);
  if (!usuario.rol.esTotal) throw new Error("Tiene que ser un usuario con acceso total.");

  for (const { clave, nombre, permisos } of ROLES_DE_STOCK) {
    const rol = await identidad.rol.upsert({ where: { clave }, create: { clave, nombre }, update: {} });
    await stock.accesoRol.upsert({ where: { rolId: rol.id }, create: { rolId: rol.id, permisos: [...permisos] }, update: {} });
  }
  const administrador = await identidad.rol.findUnique({ where: { clave: "administrador" } });
  if (administrador) await stock.accesoRol.upsert({ where: { rolId: administrador.id }, create: { rolId: administrador.id, permisos: ["ADMINISTRAR"] }, update: {} });

  const resumen = await cargarInventario(stock, usuario);
  console.log(`Listo: ${resumen.productos} productos, ${resumen.unidades} unidades.`);
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error("No se pudo cargar el inventario:", e instanceof Error ? e.message : e);
    process.exit(1);
  });
