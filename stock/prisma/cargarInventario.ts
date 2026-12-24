import type { PrismaClient } from "../src/generated/prisma/client";
import { INVENTARIO, SUGERENCIAS, type Articulo, type Pieza } from "./inventario";

/**
 * Carga inicial: productos, qué tiene cada tupper y el alta de las cantidades a
 * nombre de `usuario`. Es todo o nada, y no corre si ya hay productos.
 */
export async function cargarInventario(
  stock: PrismaClient,
  usuario: { id: number; email: string },
  inventario: readonly Articulo[] = INVENTARIO,
) {
  return stock.$transaction(
    async (tx) => {
      // Si se corre dos veces a la vez, la segunda espera y encuentra los productos.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('stock.inventario'))`;
      if ((await tx.producto.count()) > 0) throw new Error("Ya hay productos cargados: no se cambió nada.");

      // El mismo producto puede estar en dos cajas (el buscapolo): es un solo producto.
      const piezas = new Map<string, Pieza & { descripcion?: string }>();
      for (const articulo of inventario) {
        for (const p of [articulo, ...(articulo.contenido ?? [])]) if (!piezas.has(p.nombre)) piezas.set(p.nombre, p);
      }

      await tx.categoria.createMany({
        data: [...new Set([...piezas.values()].map((p) => p.categoria))].map((nombre) => ({ nombre })),
        skipDuplicates: true,
      });
      const categorias = new Map((await tx.categoria.findMany()).map((c) => [c.nombre, c.id]));
      await tx.producto.createMany({
        data: [...piezas.values()].map((p) => ({
          nombre: p.nombre,
          descripcion: p.descripcion,
          consumible: p.consumible ?? false,
          categoriaId: categorias.get(p.categoria)!,
        })),
      });
      const productos = new Map((await tx.producto.findMany()).map((p) => [p.nombre, p.id]));
      const id = (nombre: string) => {
        const encontrado = productos.get(nombre);
        if (!encontrado) throw new Error(`Falta el producto "${nombre}".`);
        return encontrado;
      };

      await tx.composicion.createMany({
        data: inventario.flatMap((a) =>
          (a.contenido ?? []).map((p) => ({ contenedorId: id(a.nombre), contenidoId: id(p.nombre), cantidad: p.cantidad })),
        ),
      });
      await tx.sugerencia.createMany({
        data: SUGERENCIAS.filter(([a, b]) => productos.has(a) && productos.has(b)).map(([a, b]) => ({ productoId: id(a), sugeridoId: id(b) })),
      });

      const operacion = await tx.operacion.create({ data: { tipo: "ALTA", usuarioId: usuario.id, motivo: "Inventario inicial" } });
      const alta = { operacionId: operacion.id, desde: "EXTERIOR", hacia: "DISPONIBLE" } as const;
      const movimientos = inventario.flatMap((a) => [
        { ...alta, productoId: id(a.nombre), cantidad: a.cantidad },
        ...(a.contenido ?? []).map((p) => ({ ...alta, productoId: id(p.nombre), contenedorId: id(a.nombre), cantidad: p.cantidad * a.cantidad })),
      ]);
      await tx.movimiento.createMany({ data: movimientos });

      const resumen = { productos: productos.size, unidades: movimientos.reduce((suma, m) => suma + m.cantidad, 0) };
      // El registro es de la web: se escribe con SQL para que entre en esta misma transacción.
      await tx.$executeRaw`
        INSERT INTO "public"."Registro" ("fecha", "usuarioId", "usuarioEmail", "accion", "entidad", "entidadId", "detalle")
        VALUES (now() AT TIME ZONE 'UTC', ${usuario.id}, ${usuario.email}, 'stock.inventario.cargar', 'operacion', ${String(operacion.id)}, ${JSON.stringify(resumen)}::jsonb)`;
      return resumen;
    },
    { timeout: 60_000 },
  );
}
