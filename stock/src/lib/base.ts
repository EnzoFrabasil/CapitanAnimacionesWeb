import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient as ClienteIdentidad } from "@/generated/identidad/client";
import { PrismaClient as ClienteStock } from "@/generated/prisma/client";

// Dos clientes para la misma base: `stock` para lo propio e `identidad` para
// los usuarios, sesiones y registro que administra la página de la colonia.
export function conectar(connectionString = process.env.DATABASE_URL) {
  return {
    stock: new ClienteStock({ adapter: new PrismaPg({ connectionString }) }),
    identidad: new ClienteIdentidad({ adapter: new PrismaPg({ connectionString }) }),
  };
}
