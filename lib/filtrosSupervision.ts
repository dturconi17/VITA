// =====================================
// CONFIGURACION DE SUPERVISIONES
// =====================================

export const SUPERVISIONES: Record<string, string[]> = {
  "SCZ": ["SANTA CRUZ"],

  "TJA": ["TARIJA"],

  "CBB": ["COCHABAMBA"],

  "ORU-CHQ": [
    "ORURO",
    "CHUQUISACA",
    "SUCRE"
  ],

  "LPZ-EAT": [
    "LA PAZ",
    "PLANTA INDUSTRIAL",
    "MANCO KAPAC"
  ],

  "PTS": ["POTOSI"],
};

// =====================================
// FILTRO SQL POR SUPERVISION
// =====================================

export function buildFiltroSupervision(
  supervision: string,
  columna: string = "v.sucursal"
): string {

  if (!supervision || supervision === "todo") {
    return "";
  }

  if (!Object.prototype.hasOwnProperty.call(
    SUPERVISIONES, supervision
  )) {
    return "AND 1 = 0";
  }

  const sucursales = SUPERVISIONES[supervision];

  const condiciones = sucursales.map(
    (sucursal) => `
      UPPER(LTRIM(RTRIM(${columna})))
      COLLATE Latin1_General_CI_AI
      LIKE '%${sucursal}%'
    `
  );

  return `AND (${condiciones.join(" OR ")})`;
}