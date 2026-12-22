import { buildFiltroSupervision } from "@/lib/filtrosSupervision";

export const queryFiltros = (supervision: string = "todo") => {

  const filtroSupervision = buildFiltroSupervision(supervision);

  return `
    SELECT DISTINCT
      UPPER(LTRIM(RTRIM(v.nombre_grupo))) AS nombre_grupo
    FROM sales.v_venta_total v
    WHERE v.estado_factura = 'V'
      ${filtroSupervision}
    ORDER BY nombre_grupo
  `;
};