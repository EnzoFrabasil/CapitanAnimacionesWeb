import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient as ClienteIdentidad } from "@/generated/identidad/client";
import { PrismaClient as ClienteStock, type Prisma } from "@/generated/prisma/client";

// Dos clientes para la misma base: `stock` para lo propio e `identidad` para
// los usuarios, sesiones y registro que administra la página de la colonia.
export function conectar(connectionString = process.env.DATABASE_URL) {
  return {
    stock: new ClienteStock({ adapter: new PrismaPg({ connectionString }) }),
    identidad: new ClienteIdentidad({ adapter: new PrismaPg({ connectionString }) }),
  };
}

/** Transacción abierta: lo que se hace con ella se guarda todo junto, o nada. */
export type Tx = Prisma.TransactionClient;

// Una sola conexión por proceso (en desarrollo, el hot reload abriría otras).
const global = globalThis as unknown as { conexiones?: ReturnType<typeof conectar> };
const conexiones = (global.conexiones ??= conectar());

export const { stock, identidad } = conexiones;
