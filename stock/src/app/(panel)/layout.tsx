import Image from "next/image";
import Link from "next/link";
import { cerrarSesion } from "@/app/ingresar/acciones";
import { Navegacion } from "@/componentes/Navegacion";
import { cuantoPorLimpiar } from "@/consultas/limpieza";
import { exigirUsuario, puede } from "@/modulos/identidad";


export default async function LayoutPanel({ children }: LayoutProps<"/">) {
  const usuario = await exigirUsuario();
  const limpia = puede(usuario, "LIMPIEZA");
  const porLimpiar = limpia ? await cuantoPorLimpiar() : 0;
  const secciones = [
    ...(puede(usuario, "EVENTOS")
      ? [
          { href: "/", nombre: "Eventos" },
          { href: "/productos", nombre: "Productos" },
        ]
      : []),
    ...(limpia ? [{ href: "/limpieza", nombre: porLimpiar > 0 ? `Limpieza (${porLimpiar})` : "Limpieza" }] : []),
    ...(puede(usuario, "ADMINISTRAR")
      ? [
          { href: "/control", nombre: "Control" },
          { href: "/analiticas", nombre: "Analíticas" },
          { href: "/registro", nombre: "Registro" },
          { href: "/empleados", nombre: "Empleados" },
        ]
      : []),
  ];
  return (
    <>
      <header className="bg-marino text-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 px-4 pt-3 sm:pb-3">
          <Link href="/" className="flex items-center gap-2 font-titulo text-lg font-semibold">
            <Image src="/marca/logo-circular.png" alt="" width={512} height={512} className="size-9 rounded-full" />
            Stock
          </Link>
          <div className="ml-auto flex items-center gap-4 text-sm sm:order-last">
            <Link href="/cuenta" className="max-w-32 truncate py-2 hover:underline">{usuario.nombre}</Link>
            <form action={cerrarSesion}>
              <button className="py-2 font-medium hover:underline">Salir</button>
            </form>
          </div>
          <Navegacion secciones={secciones} />
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">{children}</main>
    </>
  );
}
