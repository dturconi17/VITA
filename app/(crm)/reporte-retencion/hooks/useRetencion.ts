
"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import type { ClienteMigracion } from "../types";

export function useRetencion() {
  const [periodos, setPeriodos] = useState<string[]>([]);

  const [desde, setDesdeInterno] = useState("");
  const [hasta, setHastaInterno] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [data, setData] = useState<
    ClienteMigracion[] | null
  >(null);

  const [periodosConsultados, setPeriodosConsultados] =
    useState<{
      desde: string;
      hasta: string;
    } | null>(null);

  const consultaRef = useRef<AbortController | null>(
    null
  );

  // ==========================================
  // INVALIDAR CONSULTA ANTERIOR
  // ==========================================

  const invalidarConsulta = useCallback(() => {
    consultaRef.current?.abort();
    consultaRef.current = null;

    setData(null);
    setPeriodosConsultados(null);
    setLoading(false);
    setError("");
  }, []);

  // ==========================================
  // CAMBIAR PERÍODOS
  // ==========================================

  const setDesde = useCallback(
    (valor: string) => {
      if (valor === desde) return;

      invalidarConsulta();
      setDesdeInterno(valor);
    },
    [desde, invalidarConsulta]
  );

  const setHasta = useCallback(
    (valor: string) => {
      if (valor === hasta) return;

      invalidarConsulta();
      setHastaInterno(valor);
    },
    [hasta, invalidarConsulta]
  );

  // ==========================================
  // OBTENER PERÍODOS DISPONIBLES
  // ==========================================

  useEffect(() => {
    const controller = new AbortController();

    async function cargarPeriodos() {
      try {
        const response = await fetch(
          "/api/reporte-retencion/periodos",
          {
            signal: controller.signal,
          }
        );

        if (!response.ok) {
          throw new Error(
            "Error obteniendo períodos"
          );
        }

        const json: { periodo: string }[] =
          await response.json();

        if (controller.signal.aborted) return;

        const disponibles = json
          .map((x) => String(x.periodo))
          .sort()
          .reverse();

        setPeriodos(disponibles);

        if (disponibles.length >= 2) {
          setDesdeInterno(disponibles[1]);
          setHastaInterno(disponibles[0]);
        }

      } catch (err) {
        if (controller.signal.aborted) return;

        console.error(err);

        setError(
          "No fue posible cargar los períodos."
        );
      }
    }

    cargarPeriodos();

    return () => {
      controller.abort();
      consultaRef.current?.abort();
    };
  }, []);

  // ==========================================
  // CONSULTAR MIGRACIÓN
  // ==========================================

  const cargarReporte = useCallback(async () => {
    if (!desde || !hasta) {
      setError("Seleccioná ambos períodos.");
      return;
    }

    if (desde >= hasta) {
      setError(
        "El período Desde debe ser anterior al período Hasta."
      );
      return;
    }

    // Cancelar cualquier consulta anterior
    consultaRef.current?.abort();

    const controller = new AbortController();

    consultaRef.current = controller;

    try {
      setLoading(true);
      setError("");
      setData(null);
      setPeriodosConsultados(null);

      const response = await fetch(
        "/api/reporte-retencion",
        {
          method: "POST",

          headers: {
            "Content-Type": "application/json",
          },

          body: JSON.stringify({
            desde,
            hasta,
          }),

          signal: controller.signal,
        }
      );

      const json = await response.json();

      if (
        controller.signal.aborted ||
        consultaRef.current !== controller
      ) {
        return;
      }

      if (!response.ok) {
        throw new Error(
          json.error ||
          "Error obteniendo migración."
        );
      }

      if (!Array.isArray(json.clientes)) {
        throw new Error(
          "La API no devolvió un listado válido de clientes."
        );
      }

      setData(json.clientes);

      setPeriodosConsultados({
        desde,
        hasta,
      });

    } catch (err) {
      if (
        controller.signal.aborted ||
        consultaRef.current !== controller
      ) {
        return;
      }

      console.error(err);

      setError(
        err instanceof Error
          ? err.message
          : "No fue posible obtener el reporte."
      );

    } finally {
      if (consultaRef.current === controller) {
        consultaRef.current = null;
        setLoading(false);
      }
    }
  }, [desde, hasta]);

  // ==========================================
  // VALIDAR VIGENCIA DEL REPORTE
  // ==========================================

  const reporteVigente =
    data !== null &&
    periodosConsultados !== null &&
    periodosConsultados.desde === desde &&
    periodosConsultados.hasta === hasta;

  return {
    data,
    periodos,
    desde,
    hasta,
    setDesde,
    setHasta,
    recargar: cargarReporte,
    loading,
    error,

    // Nuevos campos para Generar Acción
    periodosConsultados,
    reporteVigente,
  };
}
