import { getConnection } from "../../../lib/sqlserver";
import { buildFiltroSupervision } from "../../../lib/filtrosSupervision";



// =====================================
// 🟣 FILTRO VENDEDOR
// =====================================
function buildFiltroVendedor(vendedor: string) {
  if (!vendedor || vendedor === "todo") return "";

  const limpio = vendedor
    .trim()
    .replace(/'/g, "''")
    .toUpperCase();

  return `
    AND UPPER(LTRIM(RTRIM(v.nombre_vendedor))) 
    COLLATE Latin1_General_CI_AI = '${limpio}'
  `;
}

function buildFiltroCanal(canal: string) {
  if (!canal || canal === "todo") return "";

  const limpio = canal
    .trim()
    .replace(/'/g, "''")
    .toUpperCase();

  return `
    AND UPPER(LTRIM(RTRIM(v.nombre_grupo)))
    COLLATE Latin1_General_CI_AI = '${limpio}'
  `;
}

// =====================================
// 🚀 API
// =====================================
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);

    const modo = searchParams.get("modo");

    const supervision = searchParams.get("supervision") || "todo";
    const vendedor = searchParams.get("vendedor") || "todo";
    const canal = searchParams.get("canal") || "todo";

    // 🔥 filtros dinámicos
    const filtroSupervision = buildFiltroSupervision(supervision);

    const filtroVendedor = buildFiltroVendedor(vendedor);
    const filtroCanal = buildFiltroCanal(canal);

    const filtroFinal = `
  ${filtroSupervision}
  ${filtroVendedor}
  ${filtroCanal}
`;

    const pool = await getConnection();

    // =====================================================
    // 🟣 CLIENTES POR MES (TAM)
    // =====================================================
    if (modo === "clientes") {
      console.log("Ejecutando consulta de clientes por mes con filtro:", filtroFinal);
      const result = await pool.request().query(`
        WITH tams AS (
    SELECT 'TAM 2022/2023' as TAM, 2022 as anio_inicio UNION ALL
    SELECT 'TAM 2023/2024', 2023 UNION ALL
    SELECT 'TAM 2024/2025', 2024 UNION ALL
    SELECT 'TAM 2025/2026', 2025 UNION ALL
    SELECT 'TAM 2026/2027', 2026
        ),

        meses AS (
          SELECT 1 as mes_tam, 4 as mes UNION ALL
          SELECT 2, 5 UNION ALL
          SELECT 3, 6 UNION ALL
          SELECT 4, 7 UNION ALL
          SELECT 5, 8 UNION ALL
          SELECT 6, 9 UNION ALL
          SELECT 7, 10 UNION ALL
          SELECT 8, 11 UNION ALL
          SELECT 9, 12 UNION ALL
          SELECT 10, 1 UNION ALL
          SELECT 11, 2 UNION ALL
          SELECT 12, 3
        ),

        calendario AS (
          SELECT
            t.TAM,
            m.mes_tam,
            CASE 
              WHEN m.mes >= 4 THEN t.anio_inicio
              ELSE t.anio_inicio + 1
            END as anio,
            m.mes
          FROM tams t
          CROSS JOIN meses m
        ),

        base AS (
          SELECT
            v.TAM,
            CAST(LEFT(v.[año-mes],4) AS INT) as anio,
            CAST(SUBSTRING(v.[año-mes],6,2) AS INT) as mes,
            v.codigo_cliente
          FROM sales.v_venta_total v
          WHERE 
            v.estado_factura = 'V'
            ${filtroFinal}
            AND v.TAM IN (
    'TAM 2022/2023',
    'TAM 2023/2024',
    'TAM 2024/2025',
    'TAM 2025/2026',
    'TAM 2026/2027'
)
        ),

        clientes_mes AS (
          SELECT TAM, anio, mes, COUNT(DISTINCT codigo_cliente) as clientes
          FROM base
          GROUP BY TAM, anio, mes
        ),

        corte AS (
          SELECT MAX(fecha_factura) AS ultima_fecha
          FROM sales.v_venta_total
          WHERE estado_factura = 'V'
        ),
        final AS (
    SELECT
        c.mes_tam,
        c.TAM,
        CASE
            WHEN DATEFROMPARTS(c.anio, c.mes, 1)
                 > CAST(GETDATE() AS DATE)
                 OR corte.ultima_fecha IS NULL
                 OR DATEFROMPARTS(c.anio, c.mes, 1) > corte.ultima_fecha
            THEN NULL
            ELSE ISNULL(cm.clientes, 0)
        END as clientes
    FROM calendario c
    CROSS JOIN corte
    LEFT JOIN clientes_mes cm
        ON cm.TAM = c.TAM
        AND cm.anio = c.anio
        AND cm.mes = c.mes
)

SELECT
    mes_tam,
    MAX(CASE WHEN TAM = 'TAM 2022/2023' THEN clientes END) as tam_2223,
    MAX(CASE WHEN TAM = 'TAM 2023/2024' THEN clientes END) as tam_2324,
    MAX(CASE WHEN TAM = 'TAM 2024/2025' THEN clientes END) as tam_2425,
    MAX(CASE WHEN TAM = 'TAM 2025/2026' THEN clientes END) as tam_2526,
    MAX(CASE WHEN TAM = 'TAM 2026/2027' THEN clientes END) as tam_2627
FROM final
GROUP BY mes_tam
ORDER BY mes_tam
      `);

      return Response.json(result.recordset);
    }

    // =====================================================
    // 🟢 STICKINESS
    // =====================================================
    if (modo === "stickiness") {
      const result = await pool.request().query(`
        WITH meses_base AS (
          SELECT 1 as orden, 'Abril' as mes_label, 4 as mes_num UNION ALL
          SELECT 2, 'Mayo', 5 UNION ALL
          SELECT 3, 'Junio', 6 UNION ALL
          SELECT 4, 'Julio', 7 UNION ALL
          SELECT 5, 'Agosto', 8 UNION ALL
          SELECT 6, 'Septiembre', 9 UNION ALL
          SELECT 7, 'Octubre', 10 UNION ALL
          SELECT 8, 'Noviembre', 11 UNION ALL
          SELECT 9, 'Diciembre', 12 UNION ALL
          SELECT 10, 'Enero', 1 UNION ALL
          SELECT 11, 'Febrero', 2 UNION ALL
          SELECT 12, 'Marzo', 3
        ),

tams AS (
    SELECT 'TAM 2022/2023' as TAM, 2022 as anio_inicio, 1 as orden_tam UNION ALL
    SELECT 'TAM 2023/2024', 2023, 2 UNION ALL
    SELECT 'TAM 2024/2025', 2024, 3 UNION ALL
    SELECT 'TAM 2025/2026', 2025, 4 UNION ALL
    SELECT 'TAM 2026/2027', 2026, 5
),

        clientes_mes AS (
          SELECT DISTINCT
            TAM,
            codigo_cliente,
            CAST(SUBSTRING([año-mes], 6, 2) AS INT) as mes_num
          FROM sales.v_venta_total v
          WHERE 
            v.estado_factura = 'V'
            ${filtroFinal}
        ),

        base_completa AS (
          SELECT
            t.TAM,
            t.orden_tam,
            t.anio_inicio,
            m.orden,
            m.mes_label,
            m.mes_num,
            CASE 
              WHEN m.mes_num >= 4 THEN t.anio_inicio
              ELSE t.anio_inicio + 1
            END as anio_real
          FROM tams t
          CROSS JOIN meses_base m
        ),

        pares AS (
          SELECT
            b.*,
            CASE 
              WHEN b.mes_num = 4 THEN 3
              WHEN b.mes_num = 1 THEN 12
              ELSE b.mes_num - 1
            END as mes_prev,
            CASE 
              WHEN b.mes_num = 4 THEN b.orden_tam - 1
              ELSE b.orden_tam
            END as tam_prev
          FROM base_completa b
        ),

        stickiness_calc AS (
          SELECT
            p.TAM,
            p.orden,
            p.mes_label,
            p.anio_real,
            p.mes_num,
            COUNT(DISTINCT curr.codigo_cliente) * 1.0 /
            NULLIF(COUNT(DISTINCT prev.codigo_cliente), 0) * 100 as stickiness

          FROM pares p

          LEFT JOIN tams tprev
            ON tprev.orden_tam = p.tam_prev

          LEFT JOIN clientes_mes prev
            ON prev.TAM = tprev.TAM
            AND prev.mes_num = p.mes_prev

          LEFT JOIN clientes_mes curr
            ON curr.TAM = p.TAM
            AND curr.mes_num = p.mes_num
            AND curr.codigo_cliente = prev.codigo_cliente

          GROUP BY p.TAM, p.orden, p.mes_label, p.anio_real, p.mes_num
        )

SELECT
    TAM,
    orden,
    mes_label,
    anio_real,
    DATEFROMPARTS(anio_real, mes_num, 1) as fecha_orden,
    ISNULL(stickiness, 0) as stickiness
FROM stickiness_calc
WHERE DATEFROMPARTS(anio_real, mes_num, 1)
      <= CAST(GETDATE() AS DATE)
  AND DATEFROMPARTS(anio_real, mes_num, 1) <= (
      SELECT MAX(fecha_factura)
      FROM sales.v_venta_total
      WHERE estado_factura = 'V'
  )
ORDER BY orden, fecha_orden
      `);

      return Response.json(result.recordset);
    }

    // =====================================================
    // 🟡 RETENCIÓN TAM
    // =====================================================
    if (modo === "retencion_tam") {
      const result = await pool.request().query(`
        WITH tams AS (
          SELECT
            TAM,
            TRY_CAST(LEFT(SUBSTRING(TAM, 5, 9), 4) AS INT) as anio_inicio,
            ROW_NUMBER() OVER (
              ORDER BY TRY_CAST(LEFT(SUBSTRING(TAM, 5, 9), 4) AS INT)
            ) as orden_tam
          FROM (
            SELECT DISTINCT 
              UPPER(LTRIM(RTRIM(TAM))) as TAM
            FROM sales.v_venta_total v
            WHERE estado_factura = 'V'
            ${filtroFinal}
          ) t
        ),

        clientes_tam AS (
          SELECT DISTINCT
            UPPER(LTRIM(RTRIM(TAM))) as TAM,
            codigo_cliente
          FROM sales.v_venta_total v
          WHERE estado_factura = 'V'
          ${filtroFinal}
        ),

        retencion AS (
          SELECT
            tcurr.TAM,
            tcurr.orden_tam,

            (
              SELECT COUNT(DISTINCT codigo_cliente)
              FROM clientes_tam
              WHERE TAM = tprev.TAM
            ) as clientes_prev,

            (
              SELECT COUNT(DISTINCT p.codigo_cliente)
              FROM clientes_tam p
              INNER JOIN clientes_tam c
                ON p.codigo_cliente = c.codigo_cliente
              WHERE p.TAM = tprev.TAM
                AND c.TAM = tcurr.TAM
            ) as retenidos,

            (
              SELECT COUNT(DISTINCT codigo_cliente)
              FROM clientes_tam
              WHERE TAM = tcurr.TAM
            ) as total_actual

          FROM tams tcurr
          LEFT JOIN tams tprev
            ON tprev.orden_tam = tcurr.orden_tam - 1
        )

        SELECT
          TAM,
          orden_tam,
          total_actual,
          CASE 
            WHEN clientes_prev IS NULL THEN NULL
            WHEN clientes_prev = 0 THEN 0
            ELSE (retenidos * 1.0 / clientes_prev) * 100
          END as retencion_vs_anterior
        FROM retencion
        ORDER BY orden_tam
      `);

      return Response.json(result.recordset);
    }



if (modo === "segmentacion_clientes") {
      const result = await pool.request().query(`
SELECT
YEAR(fecha_factura) AS anio,
nombre_cliente,
nombre_vendedor,
ciudad_cliente,
SUM(total_venta) AS facturacion,
COUNT(DISTINCT id_sale_invoice) AS transacciones
FROM sales.v_venta_total
WHERE estado_factura='V'
GROUP BY
YEAR(fecha_factura),
nombre_cliente,
nombre_vendedor,
ciudad_cliente
    `);

      return Response.json(result.recordset);
    }









    
    // =====================================================
    // 🔴 REGION
    // =====================================================
    if (modo === "region") {
      const result = await pool.request().query(`
        SELECT 
          r.region,
          ISNULL(SUM(CASE WHEN v.TAM = 'TAM 2023/2024' THEN v.total_venta END), 0) as tam_2324,
          ISNULL(SUM(CASE WHEN v.TAM = 'TAM 2024/2025' THEN v.total_venta END), 0) as tam_2425,
          ISNULL(SUM(CASE WHEN v.TAM = 'TAM 2025/2026' THEN v.total_venta END), 0) as tam_2526
        FROM (
          SELECT DISTINCT ciudad_cliente as region
          FROM sales.v_venta_total
        ) r
        LEFT JOIN sales.v_venta_total v
          ON r.region = v.ciudad_cliente
          AND v.estado_factura = 'V'
          ${filtroFinal}
        GROUP BY r.region
        ORDER BY r.region
      `); 

      return Response.json(result.recordset);
    }

    // =====================================================
    // 🔹 KPIs
    // =====================================================
    // dw.fact_ventas: no se ha validado la disponibilidad de los campos
    // de sucursal, vendedor y canal. No devolver totales sin filtrar
    // cuando el consumidor solicita un filtro.
    if (filtroFinal.trim()) {
      return Response.json(
        { error: "Filtros no disponibles para este modo de ventas" },
        { status: 400 }
      );
    }

    const kpisResult = await pool.request().query(`
      SELECT 
        COUNT(DISTINCT(nro_fac_ndc)) as cnt_facturas,
        COUNT(*) as transacciones,
        SUM(total_neto) as total_neto
      FROM dw.fact_ventas
    `);

    if (modo !== "dashboard") {
      return Response.json(kpisResult.recordset[0]);
    }

    // =====================================================
    // 🔹 SERIES
    // =====================================================
    const seriesResult = await pool.request().query(`
      SELECT 
        CAST(fecha as date) as fecha,
        SUM(total_neto) as total_neto
      FROM dw.fact_ventas
      GROUP BY CAST(fecha as date)
      ORDER BY fecha
    `);

    return Response.json({
      kpis: kpisResult.recordset[0],
      series: seriesResult.recordset,
    });

  } catch (error) {
    console.error(error);
    return Response.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    );
  }
}