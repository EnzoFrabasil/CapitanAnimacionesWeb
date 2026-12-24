import { NextResponse, type NextRequest } from "next/server";
import { pareceToken } from "@/modulos/identidad/claves";
import { COOKIE_SESION } from "@/modulos/identidad/cookie";

// Primera barrera, sin ir a la base. Cada página y acción valida la sesión de verdad.
export function proxy(request: NextRequest) {
  if (pareceToken(request.cookies.get(COOKIE_SESION)?.value)) return NextResponse.next();
  return NextResponse.redirect(new URL("/ingresar", request.url));
}

export const config = { matcher: ["/((?!ingresar|_next|marca).*)"] };
