export interface ResumenRetencion {
    clientes_mes:number;
    activos:number;
    perdidos:number;
    recuperados:number;
    clientes_mes_desde:number;
    retencion:number;
    recuperacion:number;
}


export interface ClienteMigracion {
  codigo_cliente: string;
  nombre_cliente: string;
  nombre_subgrupo: string;

  estado_origen: string;
  estado_destino: string;

  ciclo_origen: string;
  ciclo_destino: string;

  compro_origen: number;
  compro_destino: number;

  venta_origen: number;
  venta_destino: number;

  movimiento_compra: string;
}
// ==========================================
// GENERAR ACCIÓN COMERCIAL
// ==========================================

export type VistaAccion = "estado" | "ciclo";

export interface SeleccionAccion {
  desde: string;
  hasta: string;
  vista: VistaAccion;
  origen: string;
  destino: string;
}

export interface FarmaciaContacto {
  codigo_cliente_nuevo: string;
  nombre_farmacia: string;
  telefono: string | null;
  direccion: string | null;
  tiene_telefono: boolean;
}

export interface ClienteAccion extends ClienteMigracion {
  tiene_contacto: boolean;
  cantidad_farmacias: number;
  farmacias_con_telefono: number;
  farmacias: FarmaciaContacto[];
}

export interface ResumenAccion {
  clientes_historicos: number;
  clientes_con_coincidencia: number;
  clientes_sin_coincidencia: number;
  farmacias_asociadas: number;
  farmacias_con_telefono: number;
  farmacias_sin_telefono: number;
  cobertura_telefonica: number;
}

export interface ResultadoAccion {
  seleccion: SeleccionAccion;
  resumen: ResumenAccion;
  clientes: ClienteAccion[];
}