"use client";

import { useMemo, useState } from "react";
import type { ClienteAccion } from "../types";
import styles from "./TablaContactos.module.css";

interface TablaContactosProps { clientes: ClienteAccion[]; }
type Filtro = "todos" | "conTelefono" | "sinTelefono";
const POR_PAGINA = 20;
const nf = new Intl.NumberFormat("es-AR");
const normalizar = (valor: unknown) => String(valor ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

export default function TablaContactos({ clientes }: TablaContactosProps) {
  const [busqueda, setBusqueda] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [pagina, setPagina] = useState(1);

  const farmacias = useMemo(() => clientes.flatMap(cliente =>
    cliente.farmacias.map(farmacia => ({
      historico: cliente.codigo_cliente,
      nuevo: farmacia.codigo_cliente_nuevo,
      nombre: farmacia.nombre_farmacia,
      telefono: farmacia.telefono,
      direccion: farmacia.direccion,
      tieneTelefono: farmacia.tiene_telefono,
    }))
  ), [clientes]);

  const filtradas = useMemo(() => {
    const texto = normalizar(busqueda);
    return farmacias.filter(f => {
      if (filtro === "conTelefono" && !f.tieneTelefono) return false;
      if (filtro === "sinTelefono" && f.tieneTelefono) return false;
      return !texto || [f.historico, f.nuevo, f.nombre, f.telefono, f.direccion].some(v => normalizar(v).includes(texto));
    });
  }, [farmacias, busqueda, filtro]);

  const conTelefono = filtradas.filter(f => f.tieneTelefono).length;
  const totalPaginas = Math.max(1, Math.ceil(filtradas.length / POR_PAGINA));
  const actual = Math.min(pagina, totalPaginas);
  const inicio = (actual - 1) * POR_PAGINA;
  const filas = filtradas.slice(inicio, inicio + POR_PAGINA);
  const sinCoincidencia = clientes.filter(c => c.farmacias.length === 0).length;

  return (
    <section className={styles.section}>
      <h3 className={styles.title}>Contactos comerciales</h3>
      <p className={styles.subtitle}>Una fila por farmacia asociada al segmento seleccionado.</p>
      <div className={styles.filters}>
        <input type="search" aria-label="Buscar farmacias" placeholder="Buscar cliente, código, teléfono o dirección..." value={busqueda} onChange={e => { setBusqueda(e.target.value); setPagina(1); }} />
        <select aria-label="Disponibilidad telefónica" value={filtro} onChange={e => { setFiltro(e.target.value as Filtro); setPagina(1); }}>
          <option value="todos">Todas las farmacias</option>
          <option value="conTelefono">Con teléfono</option>
          <option value="sinTelefono">Sin teléfono</option>
        </select>
        {(busqueda || filtro !== "todos") && <button type="button" onClick={() => { setBusqueda(""); setFiltro("todos"); setPagina(1); }}>Limpiar filtros</button>}
      </div>
      <div className={styles.summary}>
        <span>Farmacias: <strong>{nf.format(filtradas.length)} / {nf.format(farmacias.length)}</strong></span>
        <span>Con teléfono: <strong className={styles.green}>{nf.format(conTelefono)}</strong></span>
        <span>Sin teléfono: <strong>{nf.format(filtradas.length - conTelefono)}</strong></span>
      </div>
      {sinCoincidencia > 0 && <p className={styles.note}>{nf.format(sinCoincidencia)} clientes históricos sin farmacia asociada no se incluyen en esta tabla.</p>}
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead><tr>{["Código histórico", "Código nuevo", "Cliente", "Teléfono", "Dirección"].map(t => <th key={t} scope="col">{t}</th>)}</tr></thead>
          <tbody>
            {filas.map(f => <tr key={JSON.stringify([f.historico, f.nuevo])}>
              <td>{f.historico}</td>
              <td>{f.nuevo}</td>
              <td className={styles.name}>{f.nombre?.trim() || "—"}</td>
              <td className={f.tieneTelefono ? styles.green : styles.muted}>{(f.telefono ?? "").split("|").map(t => t.trim()).filter(Boolean).join(" / ") || "—"}</td>
              <td>{f.direccion?.trim() || "—"}</td>
            </tr>)}
            {!filas.length && <tr><td colSpan={5} className={styles.empty}>No se encontraron farmacias para los filtros seleccionados.</td></tr>}
          </tbody>
        </table>
      </div>
      <div className={styles.pagination}>
        <span>Mostrando {filtradas.length ? inicio + 1 : 0}–{Math.min(inicio + POR_PAGINA, filtradas.length)} de {nf.format(filtradas.length)} farmacias</span>
        <div className={styles.controls}>
          <button type="button" disabled={actual <= 1} onClick={() => setPagina(actual - 1)}>Anterior</button>
          <span>Página {actual} de {totalPaginas}</span>
          <button type="button" disabled={actual >= totalPaginas} onClick={() => setPagina(actual + 1)}>Siguiente</button>
        </div>
      </div>
    </section>
  );
}
