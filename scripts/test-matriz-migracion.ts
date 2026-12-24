
import assert from "node:assert/strict";

import {
  construirMatriz,
} from "../app/(crm)/reporte-retencion/utils/construirMatriz";

import type {
  ResultadoMatriz,
} from "../app/(crm)/reporte-retencion/utils/construirMatriz";

import type {
  ClienteMigracion,
} from "../app/(crm)/reporte-retencion/types";

// ==========================================
// GENERADOR DE CLIENTES FICTICIOS
// ==========================================

function crearCliente(
  id: number,
  estadoOrigen: string,
  estadoDestino: string,
  cicloOrigen: string,
  cicloDestino: string
): ClienteMigracion {
  return {
    codigo_cliente: `TEST${id}`,
    nombre_cliente: `Cliente ${id}`,
    nombre_subgrupo: "FARMACIAS",
    estado_origen: estadoOrigen,
    estado_destino: estadoDestino,
    ciclo_origen: cicloOrigen,
    ciclo_destino: cicloDestino,
    compro_origen: 0,
    compro_destino: 0,
    venta_origen: 0,
    venta_destino: 0,
    movimiento_compra: "",
  };
}

// ==========================================
// DATOS CONTROLADOS
// ==========================================

const clientes: ClienteMigracion[] = [
  ...Array.from({ length: 6 }, (_, i) =>
    crearCliente(
      i + 1,
      "Activo Fiel",
      "Activo Fiel",
      "Dentro de ciclo",
      "Dentro de ciclo"
    )
  ),

  ...Array.from({ length: 3 }, (_, i) =>
    crearCliente(
      i + 7,
      "Activo Fiel",
      "En Pausa",
      "Dentro de ciclo",
      "Alerta de ciclo"
    )
  ),

  crearCliente(
    10,
    "Activo Fiel",
    "Infiel",
    "Dentro de ciclo",
    "Atrasado"
  ),

  crearCliente(
    11,
    "Sin registro",
    "Cliente Nuevo",
    "Sin registro",
    "Sin historial suficiente"
  ),

  crearCliente(
    12,
    "Dormido",
    "Sin registro",
    "Muy atrasado",
    "Sin registro"
  ),

  crearCliente(
    13,
    "Sin clasificacion",
    "Activo Fiel",
    "Sin clasificacion",
    "Dentro de ciclo"
  ),
];

// ==========================================
// FUNCIONES AUXILIARES
// ==========================================

let exitosas = 0;
let fallidas = 0;

function prueba(
  nombre: string,
  ejecutar: () => void
) {
  try {
    ejecutar();
    exitosas++;
    console.log(`OK - ${nombre}`);
  } catch (error) {
    fallidas++;
    console.error(`ERROR - ${nombre}`);
    console.error(error);
  }
}

function obtenerCelda(
  matriz: ResultadoMatriz,
  origen: string,
  destino: string
) {
  const celda = matriz.filas
    .find(f => f.origen === origen)
    ?.celdas.find(c => c.destino === destino);

  assert.ok(
    celda,
    `No existe la celda ${origen} -> ${destino}`
  );

  return celda;
}

// ==========================================
// CONSTRUIR AMBAS MATRICES
// ==========================================

const estados = construirMatriz(
  clientes,
  "estado"
);

const ciclos = construirMatriz(
  clientes,
  "ciclo"
);

// ==========================================
// QA ESTADOS COMERCIALES
// ==========================================

console.log("\nESTADOS COMERCIALES\n");

prueba("QA-01: Total general", () => {
  assert.equal(estados.totalGeneral, 13);
});

prueba("QA-02: Permanencia Activo Fiel", () => {
  const celda = obtenerCelda(
    estados,
    "Activo Fiel",
    "Activo Fiel"
  );

  assert.equal(celda.cantidad, 6);
  assert.equal(celda.porcentaje, 60);
  assert.equal(celda.tipoMovimiento, "permanencia");
});

prueba("QA-03: Activo Fiel a En Pausa", () => {
  const celda = obtenerCelda(
    estados,
    "Activo Fiel",
    "En Pausa"
  );

  assert.equal(celda.cantidad, 3);
  assert.equal(celda.porcentaje, 30);
  assert.equal(celda.tipoMovimiento, "migracion");
});

prueba("QA-04: Activo Fiel a Infiel", () => {
  const celda = obtenerCelda(
    estados,
    "Activo Fiel",
    "Infiel"
  );

  assert.equal(celda.cantidad, 1);
  assert.equal(celda.porcentaje, 10);
});

prueba("QA-05: Ingreso al universo", () => {
  const celda = obtenerCelda(
    estados,
    "Sin registro",
    "Cliente Nuevo"
  );

  assert.equal(celda.cantidad, 1);
  assert.equal(celda.porcentaje, 100);
  assert.equal(celda.tipoMovimiento, "ingreso");
});

prueba("QA-06: Salida del universo", () => {
  const celda = obtenerCelda(
    estados,
    "Dormido",
    "Sin registro"
  );

  assert.equal(celda.cantidad, 1);
  assert.equal(celda.tipoMovimiento, "salida");
});

prueba("QA-07: Sin clasificacion", () => {
  const celda = obtenerCelda(
    estados,
    "Sin clasificacion",
    "Activo Fiel"
  );

  assert.equal(celda.cantidad, 1);
  assert.equal(
    celda.tipoMovimiento,
    "sin_clasificacion"
  );
});

prueba("QA-08: Celda sin clientes", () => {
  const celda = obtenerCelda(
    estados,
    "Activo Fiel",
    "Dormido"
  );

  assert.equal(celda.cantidad, 0);
  assert.equal(celda.porcentaje, 0);
});

// ==========================================
// QA CICLOS DE CONSUMO
// ==========================================

console.log("\nCICLOS DE CONSUMO\n");

prueba("QA-09: Total general", () => {
  assert.equal(ciclos.totalGeneral, 13);
});

prueba("QA-10: Dentro de ciclo permanece", () => {
  const celda = obtenerCelda(
    ciclos,
    "Dentro de ciclo",
    "Dentro de ciclo"
  );

  assert.equal(celda.cantidad, 6);
  assert.equal(celda.porcentaje, 60);
});

prueba("QA-11: Dentro de ciclo a Alerta", () => {
  const celda = obtenerCelda(
    ciclos,
    "Dentro de ciclo",
    "Alerta de ciclo"
  );

  assert.equal(celda.cantidad, 3);
  assert.equal(celda.porcentaje, 30);
});

prueba("QA-12: Dentro de ciclo a Atrasado", () => {
  const celda = obtenerCelda(
    ciclos,
    "Dentro de ciclo",
    "Atrasado"
  );

  assert.equal(celda.cantidad, 1);
  assert.equal(celda.porcentaje, 10);
});

prueba("QA-13: Sin historial suficiente", () => {
  const celda = obtenerCelda(
    ciclos,
    "Sin registro",
    "Sin historial suficiente"
  );

  assert.equal(celda.cantidad, 1);
  assert.equal(celda.porcentaje, 100);
});

// ==========================================
// QA CONSISTENCIA MATEMATICA
// ==========================================

console.log("\nCONSISTENCIA MATEMATICA\n");

for (const matriz of [estados, ciclos]) {

  prueba(`${matriz.vista}: Totales por fila`, () => {
    for (const fila of matriz.filas) {
      const suma = fila.celdas.reduce(
        (total, celda) => total + celda.cantidad,
        0
      );

      assert.equal(suma, fila.total);
    }
  });

  prueba(`${matriz.vista}: Porcentajes por fila`, () => {
    for (const fila of matriz.filas) {
      const suma = fila.celdas.reduce(
        (total, celda) => total + celda.porcentaje,
        0
      );

      const esperado = fila.total > 0 ? 100 : 0;

      assert.ok(
        Math.abs(suma - esperado) < 0.000001
      );
    }
  });

  prueba(`${matriz.vista}: Totales por columna`, () => {
    for (const columna of matriz.totalesColumnas) {
      const suma = matriz.filas.reduce(
        (total, fila) =>
          total +
          (
            fila.celdas.find(
              c => c.destino === columna.destino
            )?.cantidad ?? 0
          ),
        0
      );

      assert.equal(suma, columna.cantidad);
    }
  });

  prueba(`${matriz.vista}: Suma total de filas`, () => {
    const suma = matriz.filas.reduce(
      (total, fila) => total + fila.total,
      0
    );

    assert.equal(suma, matriz.totalGeneral);
  });

  prueba(`${matriz.vista}: Suma total de columnas`, () => {
    const suma = matriz.totalesColumnas.reduce(
      (total, columna) => total + columna.cantidad,
      0
    );

    assert.equal(suma, matriz.totalGeneral);
  });

  prueba(`${matriz.vista}: Indicadores individuales`, () => {
    assert.equal(matriz.permanencias, 6);
    assert.equal(matriz.migraciones, 4);
    assert.equal(matriz.ingresos, 1);
    assert.equal(matriz.salidas, 1);
    assert.equal(matriz.sinClasificacion, 1);
  });

  prueba(`${matriz.vista}: Consistencia indicadores`, () => {
    const suma =
      matriz.permanencias +
      matriz.migraciones +
      matriz.ingresos +
      matriz.salidas +
      matriz.sinClasificacion;

    assert.equal(suma, matriz.totalGeneral);
  });
}

// ==========================================
// QA CASOS ESPECIALES
// ==========================================

console.log("\nCASOS ESPECIALES\n");

prueba("QA-28: Matriz vacia", () => {
  for (const vista of ["estado", "ciclo"] as const) {
    const matriz = construirMatriz([], vista);

    assert.equal(matriz.totalGeneral, 0);

    for (const fila of matriz.filas) {
      assert.equal(fila.total, 0);

      for (const celda of fila.celdas) {
        assert.equal(celda.cantidad, 0);
        assert.equal(celda.porcentaje, 0);
      }
    }
  }
});

prueba("QA-29: Categoria adicional", () => {
  const matriz = construirMatriz(
    [
      crearCliente(
        99,
        "Categoria especial",
        "Activo Fiel",
        "Dentro de ciclo",
        "Dentro de ciclo"
      ),
    ],
    "estado"
  );

  assert.ok(
    matriz.categoriasOrigen.includes(
      "Categoria especial"
    )
  );

  assert.equal(matriz.totalGeneral, 1);
});

prueba("QA-30: Normalizacion de campo vacio", () => {
  const matriz = construirMatriz(
    [
      crearCliente(
        100,
        "",
        "Cliente Nuevo",
        "",
        "Sin historial suficiente"
      ),
    ],
    "estado"
  );

  const celda = obtenerCelda(
    matriz,
    "Sin registro",
    "Cliente Nuevo"
  );

  assert.equal(celda.cantidad, 1);
});

// ==========================================
// RESULTADO FINAL
// ==========================================

console.log("\n================================");
console.log("RESULTADO FINAL DEL QA");
console.log("================================");
console.log(`Exitosas: ${exitosas}`);
console.log(`Fallidas: ${fallidas}`);
console.log(`Total: ${exitosas + fallidas}`);

if (fallidas > 0) {
  process.exitCode = 1;
} else {
  console.log("\nTODAS LAS PRUEBAS EXITOSAS");
}
