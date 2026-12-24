"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function Navegacion({ secciones }: { secciones: { href: string; nombre: string }[] }) {
  const ruta = usePathname();
  return (
    <nav aria-label="Secciones" className="-mx-4 flex w-[calc(100%+2rem)] overflow-x-auto px-2 sm:mx-0 sm:w-auto sm:px-0">
      {secciones.map(({ href, nombre }) => {
        const activa = href === "/" ? ruta === "/" || ruta.startsWith("/eventos") : ruta.startsWith(href);
        return (
          <Link key={href} href={href} aria-current={activa ? "page" : undefined} className={`shrink-0 border-b-4 px-2.5 py-2.5 text-[15px] font-medium ${activa ? "border-amarillo" : "border-transparent text-white/80 hover:text-white"}`}>
            {nombre}
          </Link>
        );
      })}
    </nav>
  );
}
