"use client";

import { useEffect, useRef, useState } from "react";

const LADO_MAXIMO = 1000;

/** Achica la foto antes de subirla: las del celular pesan varios MB. */
async function achicar(archivo: File): Promise<File> {
  const imagen = await createImageBitmap(archivo);
  const escala = Math.min(1, LADO_MAXIMO / Math.max(imagen.width, imagen.height));
  const lienzo = document.createElement("canvas");
  lienzo.width = Math.round(imagen.width * escala);
  lienzo.height = Math.round(imagen.height * escala);
  const ctx = lienzo.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, lienzo.width, lienzo.height);
  ctx.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
  imagen.close();
  const blob = await new Promise<Blob | null>((listo) => lienzo.toBlob(listo, "image/jpeg", 0.82));
  if (!blob) throw new Error("No se pudo leer la foto");
  return new File([blob], "foto.jpg", { type: "image/jpeg" });
}

export function ElegirFoto({ etiqueta = "Foto de referencia (opcional)" }: { etiqueta?: string }) {
  const [vista, setVista] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const campo = useRef<HTMLInputElement>(null);
  useEffect(() => () => { if (vista) URL.revokeObjectURL(vista); }, [vista]);

  return (
    <div>
      <label className="block">
        <span className="etiqueta">{etiqueta}</span>
        <input
          ref={campo}
          name="foto"
          type="file"
          accept="image/*"
          className="campo file:mr-3 file:rounded-lg file:border-0 file:bg-marino/10 file:px-3 file:py-1.5 file:font-medium file:text-marino"
          onChange={async (e) => {
            const elegida = e.target.files?.[0];
            setError(false);
            setVista(null);
            if (!elegida || !campo.current) return;
            try {
              const chica = await achicar(elegida);
              const datos = new DataTransfer();
              datos.items.add(chica);
              campo.current.files = datos.files;
              setVista(URL.createObjectURL(chica));
            } catch {
              campo.current.value = "";
              setError(true);
            }
          }}
        />
      </label>
      {error && <p role="alert" className="mt-1 text-sm font-medium text-rojo">No se pudo leer esa foto. Probá con una JPG o PNG.</p>}
      {/* eslint-disable-next-line @next/next/no-img-element -- vista previa local */}
      {vista && <img src={vista} alt="Vista previa" className="mt-3 max-h-56 rounded-xl" />}
    </div>
  );
}
