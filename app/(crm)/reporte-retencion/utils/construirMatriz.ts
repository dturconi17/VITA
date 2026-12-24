
import type { ClienteMigracion } from "../types";

// ==========================================
// TIPOS
// ==========================================

export type VistaMatriz = "estado" | "ciclo";

export type TipoMovimiento =
  | "permanencia"
  | "migracion"
  | "ingreso"
  | "salida"
  | "sin_clasificacion";

export interface CeldaMatriz {
  origen: string;
  destino: string;
  cantidad: number;
  porcentaje: number;
  tipoMovimiento: TipoMovimiento;
}

export interface FilaMatriz {
  origen: string;
  total: number;
  celdas: CeldaMatriz[];
}

export interface TotalColumna {
  destino: string;
  cantidad: number;
}

export interface ResultadoMatriz {
  vista: VistaMatriz;
  categoriasOrigen: string[];
  categoriasDestino: string[];
  filas: FilaMatriz[];
  totalesColumnas: TotalColumna[];
  totalGeneral: number;
  permanencias: number;
  migraciones: number;
  ingresos: number;
  salidas: number;
  sinClasificacion: number;
}

// ==========================================
// ORDEN DE ESTADOS COMERCIALES
// ==========================================

export const ORDEN_ESTADOS = [
  "Cliente Nuevo",
  "Activo Fiel",
  "Activo Casi Fiel",
  "Activo Despierto",
  "En Pausa",
  "Infiel",
  "Dormido",
  "Reconquista",
  "Perdida Nivel 1",
  "Perdida Nivel 2",
];

// ==========================================
// ORDEN DE CICLOS DE CONSUMO
// ==========================================

export const ORDEN_CICLOS = [
  "Dentro de ciclo",
  "Alerta de ciclo",
  "Atrasado",
  "Muy atrasado",
  "Sin historial suficiente",
];

// ==========================================
// NORMALIZACIÓN
// ==========================================

function normalizar(valor: unknown): string {
  if (
    valor === null ||
    valor === undefined ||
    valor === ""
  ) {
    return "Sin registro";
  }

  return String(valor);
}

// ==========================================
// ORDENAMIENTO DE CATEGORÍAS
// ==========================================

function ordenarCategorias(
  categorias: Set<string>,
  ordenBase: string[]
): string[] {
  const adicionales = [...categorias]
    .filter(
      categoria =>
        !ordenBase.includes(categoria) &&
        categoria !== "Sin registro" &&
        categoria !== "Sin clasificacion"
    )
    .sort((a, b) => a.localeCompare(b, "es"));

  return [
    ...ordenBase,
    ...adicionales,

    ...(categorias.has("Sin clasificacion")
      ? ["Sin clasificacion"]
      : []),

    ...(categorias.has("Sin registro")
      ? ["Sin registro"]
      : []),
  ];
}

// ==========================================
// TIPO DE MOVIMIENTO
// ==========================================

function obtenerTipoMovimiento(
  origen: string,
  destino: string
): TipoMovimiento {
  if (
    origen === "Sin registro" &&
    destino === "Sin registro"
  ) {
    return "sin_clasificacion";
  }

  if (origen === "Sin registro") {
    return "ingreso";
  }

  if (destino === "Sin registro") {
    return "salida";
  }

  if (
    origen === "Sin clasificacion" ||
    destino === "Sin clasificacion"
  ) {
    return "sin_clasificacion";
  }

  if (origen === destino) {
    return "permanencia";
  }

  return "migracion";
}

// ==========================================
// CONSTRUCCIÓN DE LA MATRIZ
// ==========================================

export function construirMatriz(
  clientes: ClienteMigracion[],
  vista: VistaMatriz
): ResultadoMatriz {

  const campoOrigen =
    vista === "estado"
      ? "estado_origen"
      : "ciclo_origen";

  const campoDestino =
    vista === "estado"
      ? "estado_destino"
      : "ciclo_destino";

  const ordenBase =
    vista === "estado"
      ? ORDEN_ESTADOS
      : ORDEN_CICLOS;

  const origenes = new Set<string>();
  const destinos = new Set<string>();

  const conteos = new Map<
    string,
    Map<string, number>
  >();

  const totalesOrigen = new Map<string, number>();
  const totalesDestino = new Map<string, number>();

  let permanencias = 0;
  let migraciones = 0;
  let ingresos = 0;
  let salidas = 0;
  let sinClasificacion = 0;

  // ========================================
  // PROCESAR CLIENTES
  // ========================================

  for (const cliente of clientes) {

    const origen = normalizar(
      cliente[campoOrigen]
    );

    const destino = normalizar(
      cliente[campoDestino]
    );

    origenes.add(origen);
    destinos.add(destino);

    if (!conteos.has(origen)) {
      conteos.set(origen, new Map());
    }

    const fila = conteos.get(origen)!;

    fila.set(
      destino,
      (fila.get(destino) ?? 0) + 1
    );

    totalesOrigen.set(
      origen,
      (totalesOrigen.get(origen) ?? 0) + 1
    );

    totalesDestino.set(
      destino,
      (totalesDestino.get(destino) ?? 0) + 1
    );

    const tipo = obtenerTipoMovimiento(
      origen,
      destino
    );

    switch (tipo) {
      case "permanencia":
        permanencias++;
        break;

      case "migracion":
        migraciones++;
        break;

      case "ingreso":
        ingresos++;
        break;

      case "salida":
        salidas++;
        break;

      case "sin_clasificacion":
        sinClasificacion++;
        break;
    }
  }

  // ========================================
  // ORDENAR FILAS Y COLUMNAS
  // ========================================

  const categoriasOrigen = ordenarCategorias(
    origenes,
    ordenBase
  );

  const categoriasDestino = ordenarCategorias(
    destinos,
    ordenBase
  );

  // ========================================
  // CONSTRUIR CELDAS
  // ========================================

  const filas: FilaMatriz[] =
    categoriasOrigen.map(origen => {

      const total =
        totalesOrigen.get(origen) ?? 0;

      const celdas: CeldaMatriz[] =
        categoriasDestino.map(destino => {

          const cantidad =
            conteos
              .get(origen)
              ?.get(destino) ?? 0;

          const porcentaje =
            total > 0
              ? (cantidad / total) * 100
              : 0;

          return {
            origen,
            destino,
            cantidad,
            porcentaje,
            tipoMovimiento:
              obtenerTipoMovimiento(
                origen,
                destino
              ),
          };
        });

      return {
        origen,
        total,
        celdas,
      };
    });

  // ========================================
  // TOTALES DE COLUMNAS
  // ========================================

  const totalesColumnas: TotalColumna[] =
    categoriasDestino.map(destino => ({
      destino,
      cantidad:
        totalesDestino.get(destino) ?? 0,
    }));

  // ========================================
  // RESULTADO FINAL
  // ========================================

  return {
    vista,
    categoriasOrigen,
    categoriasDestino,
    filas,
    totalesColumnas,
    totalGeneral: clientes.length,
    permanencias,
    migraciones,
    ingresos,
    salidas,
    sinClasificacion,
  };
}
