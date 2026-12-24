// Inventario del depósito tal como lo pasó el cliente (24/12/2026).
// Se usa una sola vez, para la carga inicial: después todo se cambia desde el panel.

export interface Pieza {
  nombre: string;
  cantidad: number;
  categoria: string;
  consumible?: boolean;
}

export interface Articulo extends Pieza {
  descripcion?: string;
  /** Si tiene contenido, es un contenedor. */
  contenido?: readonly Pieza[];
}

const pieza = (categoria: string, consumible = false) => (nombre: string, cantidad = 1): Pieza => ({ nombre, cantidad, categoria, consumible });
const herramienta = pieza("Herramientas");
const accesorio = pieza("Accesorios");
const electrico = pieza("Electricidad");
const motor = pieza("Motores");
const insumo = pieza("Insumos", true);

const varios = (categoria: string, nombres: readonly string[]): Articulo[] => nombres.map((nombre) => ({ nombre, cantidad: 1, categoria }));

export const INVENTARIO: readonly Articulo[] = [
  electrico("Alargue 10 m", 4),
  electrico("Alargue 20 m", 6),
  electrico("Alargue con zapatilla cuadrada"),

  motor("Motor naranja cuadrado 2 HP", 3),
  motor("Motor amarillo grande 2 HP", 2),
  motor("Motor amarillo chico 1 HP", 4),
  motor("Motor celeste"),
  motor("Motor azul"),

  herramienta("Martillo", 3),

  {
    nombre: "Tupper cañón de espuma",
    cantidad: 1,
    categoria: "Cajas y tuppers",
    contenido: [
      accesorio("Bomba de agua"),
      accesorio("Embudo"),
      accesorio("Hélice"),
      herramienta("Agujereadora"),
      herramienta("Llave 11"),
      accesorio("Unión de manguera"),
      accesorio("Manguera azul 3/4 10 m"),
      accesorio("Manguera roja 3/4 2 m"),
      electrico("Zapatilla"),
      accesorio("Trípode"),
      accesorio("Mezclador", 2),
    ],
  },
  {
    nombre: "Tupper reparación de inflables",
    cantidad: 1,
    categoria: "Cajas y tuppers",
    contenido: [insumo("Lata de pegamento", 5), insumo("Ecole", 6), insumo("Lona inflable"), herramienta("Cutter"), herramienta("Tijera")],
  },
  {
    nombre: "Tupper electricidad",
    cantidad: 1,
    categoria: "Cajas y tuppers",
    contenido: [electrico("Tomacorriente", 10), electrico("Conexión hembra/macho", 10)],
  },
  {
    nombre: "Tupper motores chiquitos",
    cantidad: 1,
    categoria: "Cajas y tuppers",
    contenido: [motor("Motor de burbujas", 2), motor("Motor de termosellado", 2), motor("Motor de globos")],
  },
  {
    nombre: "Tupper toro mecánico",
    cantidad: 1,
    categoria: "Cajas y tuppers",
    descripcion: "Incluye las piezas del reloj mecánico",
    contenido: [
      accesorio("Cuerno de toro", 4),
      accesorio("Resorte de toro", 2),
      accesorio("Palo largo", 2),
      accesorio("Tablero de toro"),
      accesorio("Base de reloj mecánico"),
      accesorio("Aguja de reloj mecánico", 2),
    ],
  },
  {
    nombre: "Caja de herramientas mediana",
    cantidad: 1,
    categoria: "Cajas y tuppers",
    contenido: [
      herramienta("Pinza"),
      herramienta("Criquet"),
      herramienta("Tubo de criquet", 2),
      herramienta("Dado 16"),
      herramienta("Dado 12"),
      insumo("Tornillo de motor", 10),
      insumo("Arandela", 5),
      herramienta("Llave 16", 4),
      herramienta("Buscapolo"),
      herramienta("Destornillador paleta chico"),
      herramienta("Destornillador Philips"),
      herramienta("Destornillador Philips y paleta mediano"),
      herramienta("Pico de loro"),
      herramienta("Pinza mediana"),
      herramienta("Cutter"),
      herramienta("Destornillador Philips mediano"),
      herramienta("Pinza grande"),
      insumo("Cinta aisladora"),
      herramienta("Llave francesa"),
    ],
  },
  {
    nombre: "Caja de herramientas chica roja",
    cantidad: 1,
    categoria: "Cajas y tuppers",
    contenido: [
      herramienta("Juego de llaves Allen"),
      herramienta("Destornillador Philips grande"),
      herramienta("Destornillador paleta grande"),
      herramienta("Destornillador paleta chico"),
      herramienta("Destornillador paleta mediano"),
      herramienta("Destornillador Philips mediano"),
      herramienta("Llave francesa grande"),
      herramienta("Llave 10"),
      herramienta("Llave 14"),
      herramienta("Buscapolo"),
      herramienta("Pico de loro"),
      insumo("Cinta aisladora"),
    ],
  },

  ...varios("Carga y descarga", ["Zorrita CrossMaster amarilla", "Zorrita verde"]),
  ...varios("Inflables termosellados", ["Inflable rodillo", "Inflable rampa", "Inflable base", "Inflable trampolín"]),
  { nombre: "Inflable deslizante", cantidad: 2, categoria: "Inflables acuáticos" },
  ...varios("Inflables acuáticos", ["Inflable arcoíris"]),
  ...varios("Inflables", [
    "Inflable cocodrilo",
    "Inflable dardo",
    "Inflable blanco",
    "Inflable toro",
    "Inflable gran aventura",
    "Inflable Spiderman",
    "Inflable nube",
    "Inflable castillos",
    "Arco inflable",
  ]),
  { nombre: "Burbuja", cantidad: 10, categoria: "Burbujas" },
  { nombre: "Tapa de burbuja", cantidad: 12, categoria: "Burbujas" },
  ...varios("Mecánicos", ["Toro mecánico", "Reloj mecánico"]),
  ...varios("Espuma", ["Cañón de espuma", "Máquina de espuma"]),
];

/** [si llevás esto, acordate de esto otro] */
export const SUGERENCIAS: readonly (readonly [string, string])[] = [
  ["Toro mecánico", "Tupper toro mecánico"],
  ["Reloj mecánico", "Tupper toro mecánico"],
  ["Cañón de espuma", "Tupper cañón de espuma"],
];
