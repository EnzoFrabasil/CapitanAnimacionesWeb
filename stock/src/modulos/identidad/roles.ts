import type { PermisoStock } from "@/generated/prisma/enums";

/**
 * Roles que solo entran a stock. Cada usuario tiene un rol, así que las
 * combinaciones son roles aparte. Se guardan en la tabla Rol de la web.
 */
export const ROLES_DE_STOCK = [
  { clave: "empleado", nombre: "Solo stock", descripcion: "Eventos: reservar, salir y volver", permisos: ["EVENTOS"] },
  { clave: "limpieza", nombre: "Solo limpieza", descripcion: "Ve únicamente la pantalla de limpieza", permisos: ["LIMPIEZA"] },
  { clave: "stock-limpieza", nombre: "Stock y limpieza", descripcion: "Las dos cosas", permisos: ["EVENTOS", "LIMPIEZA"] },
] as const satisfies readonly { clave: string; nombre: string; descripcion: string; permisos: readonly PermisoStock[] }[];
