import { cerrarSesion } from "@/app/ingresar/acciones";
import { Portada } from "@/componentes/Portada";

export default function SinAcceso() {
  return (
    <Portada titulo="Tu usuario no tiene acceso">
      <p className="mb-4 text-center">Pedile a un administrador que te dé acceso a stock desde Empleados.</p>
      <form action={cerrarSesion}>
        <button className="boton-secundario w-full">Entrar con otro usuario</button>
      </form>
    </Portada>
  );
}
