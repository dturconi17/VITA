
"use client";

import { useEffect } from "react";

import { useAccionComercial } from "../hooks/useAccionComercial";

import type { VistaAccion } from "../types";

import TablaContactos from "./TablaContactos";
import styles from "./AccionComercial.module.css";
import layout from "../Migracion.module.css";
// ==========================================
// PROPIEDADES
// ==========================================

interface AccionComercialProps {
  desde: string;
  hasta: string;
  vista: VistaAccion;

  origen: string | null;
  destino: string | null;

  cantidadClientes: number;
  reporteVigente: boolean;
}

// ==========================================
// FORMATEADORES
// ==========================================

const formatoNumero = new Intl.NumberFormat("es-AR");

const formatoPorcentaje = new Intl.NumberFormat(
  "es-AR",
  {
    minimumFractionDigits: 1,
    maximumFractionDigits: 2,
  }
);

// ==========================================
// COMPONENTE PRINCIPAL
// ==========================================

export default function AccionComercial({
  desde,
  hasta,
  vista,
  origen,
  destino,
  cantidadClientes,
  reporteVigente,
}: AccionComercialProps) {

  const {
    resultado,
    loading,
    error,
    generarAccion,
    limpiarAccion,
  } = useAccionComercial();

  // ==========================================
  // INVALIDAR ACCIONES ANTERIORES
  // ==========================================

  useEffect(() => {
    limpiarAccion();
  }, [
    desde,
    hasta,
    vista,
    origen,
    destino,
    reporteVigente,
    cantidadClientes,
    limpiarAccion,
  ]);

  // ==========================================
  // VALIDAR SELECCIÓN
  // ==========================================

  const seleccionValida =
    reporteVigente &&
    Boolean(desde) &&
    Boolean(hasta) &&
    desde < hasta &&
    Boolean(origen) &&
    Boolean(destino) &&
    destino !== "Sin registro" &&
    cantidadClientes > 0;

  const resultadoVigente =
    resultado !== null &&
    seleccionValida &&
    resultado.seleccion.desde === desde &&
    resultado.seleccion.hasta === hasta &&
    resultado.seleccion.vista === vista &&
    resultado.seleccion.origen === origen &&
    resultado.seleccion.destino === destino
      ? resultado
      : null;

  // ==========================================
  // GENERAR ACCIÓN
  // ==========================================

  async function handleGenerarAccion() {
    if (
      !seleccionValida ||
      !origen ||
      !destino ||
      loading
    ) {
      return;
    }

    await generarAccion({
      desde,
      hasta,
      vista,
      origen,
      destino,
    });
  }

  const resumen = resultadoVigente?.resumen;

  const diferenciaClientes =
    resumen !== undefined &&
    resumen.clientes_historicos !== cantidadClientes;

  // ==========================================
  // INDICADORES
  // ==========================================

  const indicadores = resumen
    ? [
        {
          titulo: "Clientes históricos",
          valor: formatoNumero.format(
            resumen.clientes_historicos
          ),
          color: "",
        },
        {
          titulo: "Farmacias asociadas",
          valor: formatoNumero.format(
            resumen.farmacias_asociadas
          ),
          color: "blue",
        },
        {
          titulo: "Farmacias con teléfono",
          valor: formatoNumero.format(
            resumen.farmacias_con_telefono
          ),
          color: "green",
        },
        {
          titulo: "Farmacias sin teléfono",
          valor: formatoNumero.format(
            resumen.farmacias_sin_telefono
          ),
          color: "amber",
        },
        {
          titulo: "Clientes sin coincidencia",
          valor: formatoNumero.format(
            resumen.clientes_sin_coincidencia
          ),
          color: "",
        },
        {
          titulo: "Cobertura telefónica",
          valor:
            formatoPorcentaje.format(
              resumen.cobertura_telefonica
            ) + "%",
          color: "green",
        },
      ]
    : [];

  return (
    <>
      <div className={layout.accion}>
        <TarjetaAccion
          vista={vista}
          origen={origen}
          destino={destino}
          cantidadClientes={cantidadClientes}
          reporteVigente={reporteVigente && Boolean(desde) && Boolean(hasta) && desde < hasta}
          loading={loading}
          error={error}
          tieneResultado={resultadoVigente !== null}
          onGenerar={handleGenerarAccion}
          onLimpiar={limpiarAccion}
        />
      </div>
      {resultadoVigente && resumen && (
        <section className={`${styles.card} ${layout.resultados}`}>
          <div className={styles.header}>
            <h3 className={styles.title}>Resultado de la acción comercial</h3>
            <p className={styles.subtitle}>{origen} → {destino}</p>
          </div>
          {diferenciaClientes && (
            <div role="alert" className={styles.warning}>
              La cantidad de clientes recuperados no coincide con el informe original.
              Volvé a consultar los períodos antes de utilizar estos contactos.
              <p>Informe: {formatoNumero.format(cantidadClientes)} | Acción: {formatoNumero.format(resumen.clientes_historicos)}</p>
            </div>
          )}
          <div className={styles.indicators}>
            {indicadores.map(indicador => (
              <div key={indicador.titulo} className={styles.indicator}>
                <div className={styles.indicatorLabel}>{indicador.titulo}</div>
                <div className={`${styles.indicatorValue} ${indicador.color ? styles[indicador.color] : ""}`}>
                  {indicador.valor}
                </div>
              </div>
            ))}
          </div>
          {resumen.farmacias_asociadas > 0 && (
            <div className={styles.coverage}>
              <div className={styles.coverageHeader}>
                <span>Disponibilidad de contactos</span>
                <strong className={styles.green}>{formatoPorcentaje.format(resumen.cobertura_telefonica)}%</strong>
              </div>
              <div className={styles.progressTrack}>
                <div className={styles.progressFill} style={{ width: `${Math.min(100, Math.max(0, resumen.cobertura_telefonica))}%` }} />
              </div>
              <div className={styles.coverageFooter}>
                <span>{formatoNumero.format(resumen.farmacias_con_telefono)} con teléfono</span>
                <span>{formatoNumero.format(resumen.farmacias_sin_telefono)} sin teléfono</span>
              </div>
            </div>
          )}
          {resumen.clientes_historicos === 0 && (
            <p className={styles.helper}>No se encontraron clientes para la migración seleccionada.</p>
          )}
          {resumen.clientes_historicos > 0 && resumen.farmacias_asociadas === 0 && (
            <div className={styles.warning}>Se encontraron clientes históricos, pero ninguno tiene coincidencia en el maestro de contactos.</div>
          )}
          {!diferenciaClientes && resultadoVigente.clientes.length > 0 && (
            <div className={layout.tabla}>
              <TablaContactos clientes={resultadoVigente.clientes} />
            </div>
          )}
        </section>
      )}
    </>
  );
}

// ==========================================
// NUEVA TARJETA DE ACCIÓN COMERCIAL
// ==========================================

interface TarjetaAccionProps {
  vista: VistaAccion;
  origen: string | null;
  destino: string | null;
  cantidadClientes: number;
  reporteVigente: boolean;
  loading: boolean;
  error: string;
  tieneResultado: boolean;
  onGenerar: () => void;
  onLimpiar: () => void;
}

export function TarjetaAccion({
  vista,
  origen,
  destino,
  cantidadClientes,
  reporteVigente,
  loading,
  error,
  tieneResultado,
  onGenerar,
  onLimpiar,
}: TarjetaAccionProps) {

  const seleccionValida =
    reporteVigente &&
    Boolean(origen) &&
    Boolean(destino) &&
    destino !== "Sin registro" &&
    cantidadClientes > 0;

  return (
    <section className={styles.card}>

      {/* ENCABEZADO */}

      <div className={styles.header}>

        <h3 className={styles.title}>
          Acción comercial
        </h3>

        <p className={styles.subtitle}>
          Recuperá los contactos asociados
          al segmento seleccionado.
        </p>

      </div>

      {/* MIGRACIÓN SELECCIONADA */}

      <div className={styles.selection}>

        <div className={styles.selectionItem}>

          <span className={styles.label}>
            {vista === "estado"
              ? "Estado origen"
              : "Ciclo origen"}
          </span>

          <span
            className={
              origen
                ? styles.selectionValue
                : styles.emptyValue
            }
          >
            {origen ?? "Seleccionar"}
          </span>

        </div>

        <span
          className={styles.arrow}
          aria-hidden="true"
        >
          →
        </span>

        <div className={styles.selectionItem}>

          <span className={styles.label}>
            {vista === "estado"
              ? "Estado destino"
              : "Ciclo destino"}
          </span>

          <span
            className={
              destino
                ? styles.selectionValue
                : styles.emptyValue
            }
          >
            {destino ?? "Seleccionar"}
          </span>

        </div>

      </div>

      {/* CLIENTES SELECCIONADOS */}

      <div className={styles.clientCounter}>

        <strong className={styles.clientNumber}>
          {formatoNumero.format(
            cantidadClientes
          )}
        </strong>

        <span className={styles.clientLabel}>
          Clientes seleccionados
        </span>

      </div>

      {/* BOTONES */}

      <div className={styles.actions}>

        <button
          type="button"
          className={styles.primaryButton}
          disabled={!seleccionValida || loading}
          onClick={onGenerar}
        >
          {loading
            ? "Generando..."
            : "Generar Acción"}
        </button>

        {(loading || tieneResultado || error) && (

          <button
            type="button"
            className={styles.secondaryButton}
            onClick={onLimpiar}
          >
            {loading ? "Cancelar" : "Limpiar"}
          </button>

        )}

      </div>

      {/* AYUDA */}

      {!seleccionValida && (
        <p className={styles.helper}>
          {!reporteVigente
            ? "Consultá los períodos seleccionados."
            : "Seleccioná una categoría de origen y destino con clientes."}
        </p>
      )}

      {/* CARGA */}

      {loading && (
        <div
          role="status"
          className={styles.loading}
        >
          <span
            className={styles.spinner}
            aria-hidden="true"
          />

          Recuperando contactos...
        </div>
      )}

      {/* ERROR */}

      {error && (
        <div
          role="alert"
          className={styles.error}
        >
          {error}
        </div>
      )}

      {/* RESULTADO EXITOSO */}

      {tieneResultado && !loading && !error && (
        <div
          role="status"
          className={styles.success}
        >
          Consulta finalizada. Revisá los
          resultados debajo del informe.
        </div>
      )}

    </section>
  );
}
