
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import sql from "mssql";

import { getConnection } from "@/lib/sqlserver";
import { queryRetencion } from "@/lib/sql/reporte-retencion";
import { queryContactosAccion } from "@/lib/sql/reporte-retencion-accion";

import type {
  ClienteMigracion,
  ClienteAccion,
  FarmaciaContacto,
  SeleccionAccion,
  ResumenAccion,
  ResultadoAccion,
} from "@/app/(crm)/reporte-retencion/types";

export const runtime = "nodejs";

// ==========================================
// CATEGORÍAS PERMITIDAS
// ==========================================

const ESTADOS = [
  "Activo Fiel",
  "Activo Casi Fiel",
  "Activo Despierto",
  "Cliente Nuevo",
  "En Pausa",
  "Infiel",
  "Perdida Nivel 1",
  "Perdida Nivel 2",
  "Dormido",
  "Reconquista",
  "Sin registro",
  "Sin clasificacion",
];

const CICLOS = [
  "Dentro de ciclo",
  "Sin historial suficiente",
  "Muy atrasado",
  "Alerta de ciclo",
  "Atrasado",
  "Sin registro",
  "Sin clasificacion",
];

// ==========================================
// TIPO DE RESULTADO SQL
// ==========================================

interface FilaContacto {
  codigo_cliente_historico: string;
  codigo_cliente_nuevo: string | null;
  codigo_cliente_antiguo: string | null;
  nombre_farmacia: string | null;
  telefono: string | null;
  direccion: string | null;
  tiene_contacto: number;
  tiene_telefono: number;
}

// ==========================================
// FUNCIONES AUXILIARES
// ==========================================

function periodoValido(valor: unknown): valor is string {
  return (
    typeof valor === "string" &&
    /^\d{6}$/.test(valor) &&
    valor.slice(4) >= "01" &&
    valor.slice(4) <= "12"
  );
}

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

function errorResponse(
  mensaje: string,
  status: number
) {
  return NextResponse.json(
    { error: mensaje },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}

// ==========================================
// API GENERAR ACCIÓN
// ==========================================

export async function POST(req: NextRequest) {
  try {
    // ======================================
    // 0. PROTECCIÓN TEMPORAL DE DESARROLLO
    // ======================================

    if (
      process.env.NODE_ENV !== "development" ||
      process.env.VERCEL
    ) {
      return errorResponse(
        "Funcionalidad no habilitada en este ambiente.",
        403
      );
    }

    const authorization =
      req.headers.get("authorization") ?? "";

    const token = authorization
      .match(/^Bearer\s+(\S+)$/i)?.[1];

    if (!token) {
      return errorResponse(
        "Sesión requerida.",
        401
      );
    }

    const supabaseUrl =
      process.env.NEXT_PUBLIC_SUPABASE_URL;

    const supabaseKey =
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseKey) {
      return errorResponse(
        "Configuración de autenticación incompleta.",
        500
      );
    }

    const supabase = createClient(
      supabaseUrl,
      supabaseKey,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      }
    );

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return errorResponse(
        "Sesión inválida.",
        401
      );
    }

    const usuariosAutorizados = (
      process.env.ACCION_ALLOWED_USER_IDS ?? ""
    )
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean);

    if (!usuariosAutorizados.includes(user.id)) {
      return errorResponse(
        "Usuario no autorizado.",
        403
      );
    }

    // ======================================
    // 1. VALIDAR PARÁMETROS
    // ======================================

    const body = await req.json().catch(() => null);

    if (!body || typeof body !== "object") {
      return errorResponse(
        "Solicitud inválida.",
        400
      );
    }

    const {
      desde,
      hasta,
      vista,
      origen,
      destino,
    } = body;

    if (
      !periodoValido(desde) ||
      !periodoValido(hasta) ||
      desde >= hasta
    ) {
      return errorResponse(
        "Períodos inválidos o mal ordenados.",
        400
      );
    }

    if (vista !== "estado" && vista !== "ciclo") {
      return errorResponse(
        "Vista de análisis inválida.",
        400
      );
    }

    const categorias =
      vista === "estado" ? ESTADOS : CICLOS;

    if (
      typeof origen !== "string" ||
      typeof destino !== "string" ||
      !categorias.includes(origen) ||
      !categorias.includes(destino)
    ) {
      return errorResponse(
        "Categorías de migración inválidas.",
        400
      );
    }

    if (destino === "Sin registro") {
      return errorResponse(
        "La categoría destino debe tener registro.",
        400
      );
    }

    const seleccion: SeleccionAccion = {
      desde,
      hasta,
      vista,
      origen,
      destino,
    };

    // ======================================
    // 2. CONSULTAR MIGRACIÓN
    // ======================================

    const pool = await getConnection();

    const resultadoMigracion = await pool
      .request()
      .input("desde", desde)
      .input("hasta", hasta)
      .query(queryRetencion);

    const migracion: ClienteMigracion[] =
      resultadoMigracion.recordset;

    const campoOrigen =
      vista === "estado"
        ? "estado_origen"
        : "ciclo_origen";

    const campoDestino =
      vista === "estado"
        ? "estado_destino"
        : "ciclo_destino";

    // ======================================
    // 3. FILTRAR CLIENTES SELECCIONADOS
    // ======================================

    const seleccionados = migracion.filter(
      (cliente) =>
        normalizar(cliente[campoOrigen]) === origen &&
        normalizar(cliente[campoDestino]) === destino
    );

    const clientesUnicos = new Map<
      string,
      ClienteMigracion
    >();

    for (const cliente of seleccionados) {
      const codigo = String(
        cliente.codigo_cliente ?? ""
      ).trim();

      if (codigo) {
        clientesUnicos.set(codigo, {
          ...cliente,
          codigo_cliente: codigo,
        });
      }
    }

    const codigos = Array.from(
      clientesUnicos.keys()
    );

    // ======================================
    // 4. CONSULTAR MAESTRO DE CONTACTOS
    // ======================================

    let contactos: FilaContacto[] = [];

    if (codigos.length > 0) {
      const resultadoContactos = await pool
        .request()
        .input(
          "codigos",
          sql.NVarChar(sql.MAX),
          JSON.stringify(codigos)
        )
        .query(queryContactosAccion);

      contactos = resultadoContactos.recordset;
    }

    // ======================================
    // 5. AGRUPAR FARMACIAS POR CLIENTE
    // ======================================

    const farmaciasPorCliente = new Map<
      string,
      FarmaciaContacto[]
    >();

    for (const contacto of contactos) {
      if (
        Number(contacto.tiene_contacto) !== 1 ||
        !contacto.codigo_cliente_nuevo
      ) {
        continue;
      }

      const codigo =
        contacto.codigo_cliente_historico.trim();

      const farmacia: FarmaciaContacto = {
        codigo_cliente_nuevo:
          contacto.codigo_cliente_nuevo,

        nombre_farmacia:
          contacto.nombre_farmacia ?? "",

        telefono: contacto.telefono,

        direccion: contacto.direccion,

        tiene_telefono:
          Number(contacto.tiene_telefono) === 1,
      };

      const farmacias =
        farmaciasPorCliente.get(codigo) ?? [];

      farmacias.push(farmacia);

      farmaciasPorCliente.set(
        codigo,
        farmacias
      );
    }

    // ======================================
    // 6. CONSTRUIR LISTADO DE CLIENTES
    // ======================================

    const clientes: ClienteAccion[] = Array.from(
      clientesUnicos.values()
    ).map((cliente) => {
      const farmacias =
        farmaciasPorCliente.get(
          cliente.codigo_cliente
        ) ?? [];

      return {
        ...cliente,

        tiene_contacto: farmacias.length > 0,

        cantidad_farmacias: farmacias.length,

        farmacias_con_telefono: farmacias.filter(
          (f) => f.tiene_telefono
        ).length,

        farmacias,
      };
    });

    // ======================================
    // 7. CALCULAR INDICADORES
    // ======================================

    const clientesConCoincidencia =
      clientes.filter(
        (c) => c.tiene_contacto
      ).length;

    const totalFarmacias = clientes.reduce(
      (total, c) =>
        total + c.cantidad_farmacias,
      0
    );

    const totalTelefonos = clientes.reduce(
      (total, c) =>
        total + c.farmacias_con_telefono,
      0
    );

    const resumen: ResumenAccion = {
      clientes_historicos: clientes.length,

      clientes_con_coincidencia:
        clientesConCoincidencia,

      clientes_sin_coincidencia:
        clientes.length - clientesConCoincidencia,

      farmacias_asociadas: totalFarmacias,

      farmacias_con_telefono: totalTelefonos,

      farmacias_sin_telefono:
        totalFarmacias - totalTelefonos,

      cobertura_telefonica:
        totalFarmacias > 0
          ? Number(
              (
                (totalTelefonos / totalFarmacias) *
                100
              ).toFixed(2)
            )
          : 0,
    };

    // ======================================
    // 8. RESPUESTA FINAL
    // ======================================

    const respuesta: ResultadoAccion = {
      seleccion,
      resumen,
      clientes,
    };

    return NextResponse.json(respuesta, {
      headers: {
        "Cache-Control": "no-store",
      },
    });

  } catch (error) {
    console.error(
      "Error generando acción comercial:",
      error instanceof Error
        ? error.name
        : "Error desconocido"
    );

    return errorResponse(
      "No fue posible generar la acción comercial.",
      500
    );
  }
}
