
"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { supabase } from "@/lib/supabase";

import type {
  SeleccionAccion,
  ResultadoAccion,
} from "../types";

export function useAccionComercial() {

  // ==========================================
  // ESTADOS
  // ==========================================

  const [resultado, setResultado] =
    useState<ResultadoAccion | null>(null);

  const [loading, setLoading] =
    useState(false);

  const [error, setError] =
    useState("");

  const consultaRef =
    useRef<AbortController | null>(null);

  // ==========================================
  // LIMPIAR ACCIÓN COMERCIAL
  // ==========================================

  const limpiarAccion = useCallback(() => {
    consultaRef.current?.abort();
    consultaRef.current = null;

    setResultado(null);
    setLoading(false);
    setError("");
  }, []);

  // ==========================================
  // CANCELAR AL DESMONTAR EL COMPONENTE
  // ==========================================

  useEffect(() => {
    return () => {
      consultaRef.current?.abort();
      consultaRef.current = null;
    };
  }, []);

  // ==========================================
  // GENERAR ACCIÓN COMERCIAL
  // ==========================================

  const generarAccion = useCallback(
    async (
      seleccion: SeleccionAccion
    ): Promise<ResultadoAccion | null> => {

      // Invalidar cualquier acción anterior
      limpiarAccion();

      const {
        desde,
        hasta,
        vista,
        origen,
        destino,
      } = seleccion;

      // ======================================
      // 1. VALIDAR SELECCIÓN
      // ======================================

      const periodoValido = (valor: string) =>
        /^\d{6}$/.test(valor) &&
        valor.slice(4) >= "01" &&
        valor.slice(4) <= "12";

      if (
        !periodoValido(desde) ||
        !periodoValido(hasta) ||
        desde >= hasta
      ) {
        setError(
          "Los períodos seleccionados no son válidos."
        );

        return null;
      }

      if (
        vista !== "estado" &&
        vista !== "ciclo"
      ) {
        setError(
          "La vista seleccionada no es válida."
        );

        return null;
      }

      if (
        !origen.trim() ||
        !destino.trim()
      ) {
        setError(
          "Seleccioná una categoría de origen y una de destino."
        );

        return null;
      }

      if (destino === "Sin registro") {
        setError(
          "La categoría destino debe tener registro."
        );

        return null;
      }

      // ======================================
      // 2. PREPARAR SOLICITUD
      // ======================================

      const controller =
        new AbortController();

      consultaRef.current = controller;

      try {
        setLoading(true);
        setError("");

        // ====================================
        // 3. OBTENER SESIÓN DE SUPABASE
        // ====================================

        const {
          data: { session },
          error: sessionError,
        } = await supabase.auth.getSession();

        if (
          controller.signal.aborted ||
          consultaRef.current !== controller
        ) {
          return null;
        }

        if (
          sessionError ||
          !session?.access_token
        ) {
          throw new Error(
            "Tu sesión no está disponible. Volvé a iniciar sesión."
          );
        }

        // ====================================
        // 4. CONSULTAR API
        // ====================================

        const response = await fetch(
          "/api/reporte-retencion/accion",
          {
            method: "POST",

            headers: {
              "Content-Type": "application/json",
              Authorization:
                `Bearer ${session.access_token}`,
            },

            body: JSON.stringify({
              desde,
              hasta,
              vista,
              origen,
              destino,
            }),

            signal: controller.signal,
            cache: "no-store",
          }
        );

        const json = await response
          .json()
          .catch(() => null);

        // ====================================
        // 5. DESCARTAR RESPUESTAS OBSOLETAS
        // ====================================

        if (
          controller.signal.aborted ||
          consultaRef.current !== controller
        ) {
          return null;
        }

        // ====================================
        // 6. MANEJAR ERRORES HTTP
        // ====================================

        if (!response.ok) {
          if (response.status === 401) {
            throw new Error(
              "Tu sesión no es válida. Volvé a iniciar sesión."
            );
          }

          if (response.status === 403) {
            throw new Error(
              "No tenés autorización o la funcionalidad no está habilitada en este ambiente."
            );
          }

          throw new Error(
            json?.error ||
            "No fue posible generar la acción comercial."
          );
        }

        // ====================================
        // 7. VALIDAR RESPUESTA
        // ====================================

        if (
          !json ||
          !json.seleccion ||
          !json.resumen ||
          !Array.isArray(json.clientes)
        ) {
          throw new Error(
            "La API devolvió una respuesta inválida."
          );
        }

        // Verificar que la respuesta corresponda
        // exactamente a la selección solicitada

        if (
          json.seleccion.desde !== desde ||
          json.seleccion.hasta !== hasta ||
          json.seleccion.vista !== vista ||
          json.seleccion.origen !== origen ||
          json.seleccion.destino !== destino
        ) {
          throw new Error(
            "La respuesta no coincide con la selección solicitada."
          );
        }

        // ====================================
        // 8. GUARDAR RESULTADOS
        // ====================================

        const datos: ResultadoAccion = json;

        setResultado(datos);

        return datos;

      } catch (err) {

        if (
          controller.signal.aborted ||
          consultaRef.current !== controller
        ) {
          return null;
        }

        setResultado(null);

        setError(
          err instanceof Error
            ? err.message
            : "No fue posible generar la acción comercial."
        );

        return null;

      } finally {

        if (
          consultaRef.current === controller
        ) {
          consultaRef.current = null;
          setLoading(false);
        }
      }
    },
    [limpiarAccion]
  );

  // ==========================================
  // VALORES DERIVADOS
  // ==========================================

  const tieneResultado =
    resultado !== null;

  const tieneClientes =
    resultado !== null &&
    resultado.clientes.length > 0;

  // ==========================================
  // EXPORTAR FUNCIONALIDADES DEL HOOK
  // ==========================================

  return {
    resultado,
    loading,
    error,

    tieneResultado,
    tieneClientes,

    generarAccion,
    limpiarAccion,
  };
}
