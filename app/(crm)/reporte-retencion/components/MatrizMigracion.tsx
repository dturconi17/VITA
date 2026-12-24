
"use client";

import { useMemo, useState } from "react";

import type { ClienteMigracion } from "../types";

import {
  construirMatriz,
  type VistaMatriz,
  type CeldaMatriz,
  type TipoMovimiento,
} from "../utils/construirMatriz";

import styles from "./MatrizMigracion.module.css";
import AccionComercial from "./AccionComercial";

// ==========================================
// TIPOS
// ==========================================

interface MatrizMigracionProps {
  clientes: ClienteMigracion[];
  desde: string;
  hasta: string;
  vista: VistaMatriz;
  onSeleccionar?: (celda: CeldaMatriz | null) => void;
}

// ==========================================
// FORMATOS
// ==========================================

const formatoNumero = new Intl.NumberFormat("es-AR");

const formatoPorcentaje = new Intl.NumberFormat(
  "es-AR",
  {
    minimumFractionDigits: 0,
    maximumFractionDigits: 1,
  }
);

function formatearPeriodo(periodo: string): string {
  if (!/^\d{6}$/.test(periodo)) {
    return periodo;
  }

  const anio = Number(periodo.slice(0, 4));
  const mes = Number(periodo.slice(4, 6));

  if (mes < 1 || mes > 12) {
    return periodo;
  }

  return new Intl.DateTimeFormat("es-AR", {
    month: "long",
    year: "numeric",
  }).format(new Date(anio, mes - 1, 1));
}

function mostrarPorcentaje(valor: number): string {
  if (valor > 0 && valor < 0.1) {
    return "<0,1%";
  }

  return `${formatoPorcentaje.format(valor)}%`;
}

// ==========================================
// PALETA DE MOVIMIENTOS
// ==========================================

const COLORES: Record<TipoMovimiento, string> = {
  permanencia: "100, 116, 139",
  migracion: "2, 132, 199",
  ingreso: "22, 163, 74",
  salida: "234, 88, 12",
  sin_clasificacion: "148, 163, 184",
};

const ETIQUETAS: Record<TipoMovimiento, string> = {
  permanencia: "Permanencia",
  migracion: "Migración",
  ingreso: "Ingreso al universo",
  salida: "Salida del universo",
  sin_clasificacion: "Sin clasificación",
};

function obtenerColor(celda: CeldaMatriz): string {
  if (celda.cantidad === 0) {
    return "#f1f5f9";
  }

  const intensidad =
    0.15 + (celda.porcentaje / 100) * 0.75;

  return `rgba(
    ${COLORES[celda.tipoMovimiento]},
    ${intensidad}
  )`;
}

function obtenerColorTexto(
  celda: CeldaMatriz
): string {
  if (celda.cantidad === 0) {
    return "#94a3b8";
  }

  return celda.porcentaje >= 75 &&
    celda.tipoMovimiento !== "sin_clasificacion"
    ? "#ffffff"
    : "#0f172a";
}

// ==========================================
// COMPONENTE PRINCIPAL
// ==========================================

export default function MatrizMigracion(
  props: MatrizMigracionProps
) {
  // Reinicia la selección cuando cambia el reporte.
  return (
    <ContenidoMatriz
      key={`${props.vista}-${props.desde}-${props.hasta}`}
      {...props}
    />
  );
}

function ContenidoMatriz({
  clientes,
  desde,
  hasta,
  vista,
  onSeleccionar,
}: MatrizMigracionProps) {

  const [seleccion, setSeleccion] =
    useState<CeldaMatriz | null>(null);

  const matriz = useMemo(
    () => construirMatriz(clientes, vista),
    [clientes, vista]
  );

  const titulo =
    vista === "estado"
      ? "Matriz de estados comerciales"
      : "Matriz de ciclos de consumo";

  const indicadores = [
    {
      label: "Clientes analizados",
      valor: matriz.totalGeneral,
      clase: styles.neutral,
    },
    {
      label: "Permanencias",
      valor: matriz.permanencias,
      clase: styles.neutral,
    },
    {
      label: "Migraciones",
      valor: matriz.migraciones,
      clase: styles.blue,
    },
    {
      label: "Ingresos",
      valor: matriz.ingresos,
      clase: styles.green,
    },
    {
      label: "Salidas",
      valor: matriz.salidas,
      clase: styles.orange,
    },
    {
      label: "Sin clasificación",
      valor: matriz.sinClasificacion,
      clase: styles.neutral,
    },
  ];

  function seleccionarCelda(celda: CeldaMatriz) {
    if (celda.cantidad === 0) return;

    const mismaCelda =
      seleccion?.origen === celda.origen &&
      seleccion?.destino === celda.destino;

    const nuevaSeleccion =
      mismaCelda ? null : celda;

    setSeleccion(nuevaSeleccion);
    onSeleccionar?.(nuevaSeleccion);
  }

  function limpiarSeleccion() {
    setSeleccion(null);
    onSeleccionar?.(null);
  }

  return (
    <section className={styles.container}>

      {/* ENCABEZADO */}

      <header className={styles.header}>
        <h2 className={styles.title}>
          {titulo}
        </h2>

        <p className={styles.subtitle}>
          Analizá cómo evolucionaron los clientes
          entre los períodos seleccionados.
        </p>
      </header>

      {/* INDICADORES */}

      <div className={styles.indicators}>
        {indicadores.map(indicador => (
          <div
            key={indicador.label}
            className={styles.indicator}
          >
            <span className={styles.indicatorLabel}>
              {indicador.label}
            </span>

            <strong
              className={
                `${styles.indicatorValue} ${indicador.clase}`
              }
            >
              {formatoNumero.format(indicador.valor)}
            </strong>
          </div>
        ))}
      </div>

      {/* MATRIZ */}

      <div className={styles.tableWrapper}>

        <table className={styles.table}>

          <thead>

            <tr>
              <th
                colSpan={2}
                className={styles.emptyHeader}
              />

              <th
                colSpan={matriz.categoriasDestino.length}
                className={styles.destinationHeader}
              >
                Así están ahora:{" "}
                {formatearPeriodo(hasta)}
              </th>

              <th className={styles.emptyHeader} />
            </tr>

            <tr>
              <th className={styles.emptyHeader} />

              <th className={styles.originLabel}>
                Origen / Destino
              </th>

              {matriz.categoriasDestino.map(destino => (
                <th
                  key={destino}
                  scope="col"
                  className={styles.columnHeader}
                >
                  {destino}
                </th>
              ))}

              <th
                scope="col"
                className={styles.totalHeader}
              >
                Total origen
              </th>
            </tr>

          </thead>

          <tbody>

            {matriz.filas.map((fila, indice) => (
              <tr key={fila.origen}>

                {indice === 0 && (
                  <th
                    rowSpan={matriz.filas.length}
                    className={styles.originHeader}
                  >
                    <span className={styles.verticalText}>
                      Así estaban:{" "}
                      {formatearPeriodo(desde)}
                    </span>
                  </th>
                )}

                <th
                  scope="row"
                  className={styles.rowHeader}
                >
                  {fila.origen}
                </th>

                {fila.celdas.map(celda => {

                  const seleccionada =
                    seleccion?.origen === celda.origen &&
                    seleccion?.destino === celda.destino;

                  return (
                    <td
                      key={celda.destino}
                      className={styles.cellContainer}
                    >

                      <button
                        type="button"
                        disabled={celda.cantidad === 0}
                        aria-pressed={seleccionada}
                        aria-label={
                          `${celda.origen} a ${celda.destino}: ` +
                          `${celda.cantidad} clientes, ` +
                          mostrarPorcentaje(celda.porcentaje)
                        }
                        onClick={() => seleccionarCelda(celda)}
                        title={
                          `${celda.origen} → ${celda.destino}\n` +
                          `${formatoNumero.format(celda.cantidad)} clientes\n` +
                          `${mostrarPorcentaje(celda.porcentaje)} del origen`
                        }
                        className={[
                          styles.cell,
                          seleccionada
                            ? styles.selectedCell
                            : "",
                        ].join(" ")}
                        style={{
                          backgroundColor: obtenerColor(celda),
                          color: obtenerColorTexto(celda),
                        }}
                      >

                        {celda.cantidad > 0 ? (
                          <>
                            <strong className={styles.cellNumber}>
                              {formatoNumero.format(
                                celda.cantidad
                              )}
                            </strong>

                            <span className={styles.cellPercentage}>
                              {mostrarPorcentaje(
                                celda.porcentaje
                              )}
                            </span>
                          </>
                        ) : (
                          <span>·</span>
                        )}

                      </button>

                    </td>
                  );
                })}

                <td className={styles.totalCell}>
                  {formatoNumero.format(fila.total)}
                </td>

              </tr>
            ))}

          </tbody>

          <tfoot>
            <tr>

              <th
                colSpan={2}
                className={styles.footerLabel}
              >
                Total destino
              </th>

              {matriz.totalesColumnas.map(columna => (
                <td
                  key={columna.destino}
                  className={styles.totalCell}
                >
                  {formatoNumero.format(columna.cantidad)}
                </td>
              ))}

              <td className={styles.grandTotal}>
                {formatoNumero.format(
                  matriz.totalGeneral
                )}
              </td>

            </tr>
          </tfoot>

        </table>

      </div>

      {/* REFERENCIAS */}

      <div className={styles.legend}>

        {(Object.keys(COLORES) as TipoMovimiento[])
          .map(tipo => (
            <div
              key={tipo}
              className={styles.legendItem}
            >
              <span
                className={styles.legendColor}
                style={{
                  backgroundColor:
                    `rgba(${COLORES[tipo]}, 0.65)`,
                }}
              />

              {ETIQUETAS[tipo]}
            </div>
          ))}

      </div>

      <p className={styles.note}>
        Los porcentajes se calculan sobre el total
        de clientes de cada fila. La intensidad
        del color representa la proporción
        correspondiente al estado de origen.
      </p>

      {/* SELECCIÓN */}

      {seleccion ? (

        <div className={styles.selectionPanel}>

          <div className={styles.selectionHeader}>
            <h3>Migración seleccionada</h3>

            <button
              type="button"
              className={styles.clearButton}
              onClick={limpiarSeleccion}
            >
              Limpiar selección
            </button>
          </div>

          <div className={styles.selectionGrid}>

            <div>
              <span className={styles.selectionLabel}>
                Origen
              </span>

              <strong>
                {seleccion.origen}
              </strong>
            </div>

            <div>
              <span className={styles.selectionLabel}>
                Destino
              </span>

              <strong>
                {seleccion.destino}
              </strong>
            </div>

            <div>
              <span className={styles.selectionLabel}>
                Clientes seleccionados
              </span>

              <strong className={styles.green}>
                {formatoNumero.format(
                  seleccion.cantidad
                )}
              </strong>
            </div>

            <div>
              <span className={styles.selectionLabel}>
                Porcentaje del origen
              </span>

              <strong>
                {mostrarPorcentaje(
                  seleccion.porcentaje
                )}
              </strong>
            </div>

          </div>

        </div>


      ) : (

        <div className={styles.selectionHint}>
          Seleccioná una celda de la matriz para
          analizar una migración específica.
        </div>

      )}

      {/* =====================================
          ACCIÓN COMERCIAL DESDE LA MATRIZ
      ===================================== */}

      {process.env.NODE_ENV === "development" &&
        seleccion && (
          <div
            style={{
              marginTop: 24,
              minWidth: 0,
            }}
          >
            {seleccion.destino === "Sin registro" ? (

              <div className={styles.selectionHint}>
                No se puede generar una acción comercial
                para clientes sin registro en el período
                de destino.
              </div>

            ) : (

              <AccionComercial
                key={JSON.stringify([
                  desde,
                  hasta,
                  vista,
                  seleccion.origen,
                  seleccion.destino,
                ])}
                desde={desde}
                hasta={hasta}
                vista={vista}
                origen={seleccion.origen}
                destino={seleccion.destino}
                cantidadClientes={seleccion.cantidad}
                reporteVigente={true}
              />

            )}
          </div>
        )}

    </section>
  );
}
