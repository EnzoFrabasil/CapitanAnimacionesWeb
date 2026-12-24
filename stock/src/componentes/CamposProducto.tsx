export function CamposProducto({ categorias, producto }: { categorias: string[]; producto?: { nombre: string; descripcion: string | null; categoria: string; consumible: boolean } }) {
  return (
    <>
      <label className="block">
        <span className="etiqueta">Nombre</span>
        <input name="nombre" required maxLength={120} defaultValue={producto?.nombre} className="campo" />
      </label>
      <label className="block">
        <span className="etiqueta">Categoría</span>
        <input name="categoria" required maxLength={60} list="categorias" autoComplete="off" defaultValue={producto?.categoria} className="campo" />
        <datalist id="categorias">{categorias.map((c) => <option key={c} value={c} />)}</datalist>
      </label>
      <label className="block">
        <span className="etiqueta">Descripción (opcional)</span>
        <input name="descripcion" maxLength={300} defaultValue={producto?.descripcion ?? ""} className="campo" />
      </label>
      <label className="flex items-start gap-3">
        <input name="consumible" type="checkbox" defaultChecked={producto?.consumible} className="mt-1 size-5 accent-marino" />
        <span><span className="font-medium text-marino">Se gasta con el uso</span><span className="block text-sm">Pegamento, cinta, tornillos: que no vuelva no cuenta como pérdida.</span></span>
      </label>
    </>
  );
}
