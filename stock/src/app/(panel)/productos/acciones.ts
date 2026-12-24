"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import * as deposito from "@/aplicacion/deposito";
import { ejecutar, idValido, pieza, texto, textoOpcional, type Resultado } from "@/lib/accion";
import { ErrorDeNegocio } from "@/lib/errores";
import { detectarTipoImagen, TAMANO_MAXIMO_IMAGEN } from "@/lib/imagenes";
import * as catalogo from "@/modulos/catalogo";
import { exigirAdministrador, exigirUsuario } from "@/modulos/identidad";

type Previo = Resultado | null;

const leerProducto = (datos: FormData): catalogo.DatosProducto => ({
  nombre: texto("Falta el nombre.", 120).parse(datos.get("nombre") ?? ""),
  descripcion: textoOpcional().parse(datos.get("descripcion")),
  categoria: texto("Falta la categoría.", 60).parse(datos.get("categoria") ?? ""),
  consumible: datos.get("consumible") === "on",
});
const cantidad = (minimo: number) => z.coerce.number("Falta la cantidad.").int("Usá números enteros.").min(minimo, `La cantidad mínima es ${minimo}.`).max(9999);
const motivo = (datos: FormData) => texto("Contá el motivo.", 300).parse(datos.get("nota") ?? "");

async function leerFoto(datos: FormData) {
  const archivo = datos.get("foto");
  if (!(archivo instanceof File) || archivo.size === 0) return null;
  if (archivo.size > TAMANO_MAXIMO_IMAGEN) throw new ErrorDeNegocio("La foto es demasiado pesada (máximo 3 MB).");
  const bytes = new Uint8Array(await archivo.arrayBuffer());
  const tipo = detectarTipoImagen(bytes);
  if (!tipo) throw new ErrorDeNegocio("La foto tiene que ser JPG, PNG o WebP.");
  return { tipo, datos: bytes };
}

export async function crearProducto(_p: Previo, datos: FormData): Promise<Resultado> {
  const quien = await exigirAdministrador();
  return ejecutar(async () => {
    const foto = await leerFoto(datos);
    const id = await deposito.darDeAlta(quien, leerProducto(datos), cantidad(0).parse(datos.get("cantidad")));
    if (foto) await catalogo.cambiarFoto(quien, id, foto);
    redirect(`/productos/${id}`);
  });
}

export async function editarProducto(id: number, _p: Previo, datos: FormData): Promise<Resultado> {
  const quien = await exigirAdministrador();
  return ejecutar(async () => {
    await catalogo.editarProducto(quien, idValido.parse(id), leerProducto(datos));
    return "Cambios guardados.";
  });
}

export async function guardarFoto(id: number, _p: Previo, datos: FormData): Promise<Resultado> {
  const quien = await exigirAdministrador();
  return ejecutar(async () => {
    const foto = await leerFoto(datos);
    if (!foto) throw new ErrorDeNegocio("Elegí una foto.");
    await catalogo.cambiarFoto(quien, idValido.parse(id), foto);
    return "Foto guardada.";
  });
}

export async function quitarFoto(id: number): Promise<Resultado> {
  const quien = await exigirAdministrador();
  return ejecutar(async () => {
    await catalogo.cambiarFoto(quien, idValido.parse(id), null);
    return "Foto quitada.";
  });
}

export async function cambiarActivo(id: number, activo: boolean): Promise<Resultado> {
  const quien = await exigirAdministrador();
  return ejecutar(async () => {
    await catalogo.cambiarActivo(quien, idValido.parse(id), activo === true);
    return activo ? "Producto recuperado." : "Producto eliminado: ya no se puede elegir.";
  });
}

export async function ajustar(id: number, contenedorId: number | null, signo: 1 | -1, _p: Previo, datos: FormData): Promise<Resultado> {
  const quien = await exigirAdministrador();
  return ejecutar(async () => {
    const n = cantidad(1).parse(datos.get("cantidad"));
    await deposito.ajustarCantidad(quien, idValido.parse(id), idValido.nullable().parse(contenedorId), signo === 1 ? n : -n, motivo(datos));
    return signo === 1 ? "Sumado al depósito." : "Dado de baja.";
  });
}

export async function agregarPieza(cajaId: number, _p: Previo, datos: FormData): Promise<Resultado> {
  const quien = await exigirAdministrador();
  return ejecutar(async () => {
    const nombre = texto("Falta el nombre.", 120).parse(datos.get("nombre") ?? "");
    await deposito.agregarPieza(quien, idValido.parse(cajaId), nombre, cantidad(1).parse(datos.get("cantidad")), datos.get("origen") === "suelto" ? "suelto" : "nuevo");
    return `${nombre} ahora es parte de la caja.`;
  });
}

export async function sacarPieza(cajaId: number, productoId: number): Promise<Resultado> {
  const quien = await exigirAdministrador();
  return ejecutar(async () => {
    await deposito.sacarPieza(quien, idValido.parse(cajaId), idValido.parse(productoId));
    return "Ahora está suelto en el depósito.";
  });
}

export async function yaEstaListo(p: z.infer<typeof pieza>): Promise<Resultado> {
  const quien = await exigirUsuario();
  return ejecutar(async () => {
    await deposito.recuperar(quien, pieza.parse(p), "POR_LIMPIAR", "DISPONIBLE", null);
    return "Listo: volvió a estar disponible.";
  });
}

export async function resolverRoto(p: z.infer<typeof pieza>, arreglado: boolean, _p: Previo, datos: FormData): Promise<Resultado> {
  const quien = await exigirAdministrador();
  return ejecutar(async () => {
    await deposito.recuperar(quien, pieza.parse(p), "FUERA_DE_USO", arreglado === true ? "DISPONIBLE" : "BAJA", motivo(datos));
    return arreglado ? "Volvió a estar disponible." : "Se dio de baja.";
  });
}
