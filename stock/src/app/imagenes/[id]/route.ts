import { stock } from "@/lib/base";
import { sesionActual } from "@/modulos/identidad";

// Fotos de los productos, solo para quien entró. Cambiar una foto crea otro id.
export async function GET(_request: Request, ctx: RouteContext<"/imagenes/[id]">) {
  const sesion = await sesionActual();
  if (!sesion?.permisos.length) return new Response("No autorizado", { status: 401 });
  const imagen = await stock.imagen.findUnique({ where: { id: (await ctx.params).id } });
  if (!imagen) return new Response("No encontrada", { status: 404 });
  return new Response(new Uint8Array(imagen.datos), {
    headers: { "Content-Type": imagen.tipo, "Cache-Control": "private, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" },
  });
}
