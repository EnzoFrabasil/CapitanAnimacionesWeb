import "dotenv/config";
import { defineConfig } from "prisma/config";

// La base es la misma que la de la página de la colonia. Se fuerza schema=stock
// para que las migraciones y su historial queden en "stock" y ningún comando de
// Prisma corrido desde acá toque las tablas de la web, que están en "public".
function urlDeStock(): string {
  if (!process.env.DIRECT_URL) return "";
  const url = new URL(process.env.DIRECT_URL);
  url.searchParams.set("schema", "stock");
  return url.toString();
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: urlDeStock() },
});
