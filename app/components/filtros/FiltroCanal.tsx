"use client";

import { useEffect, useState } from "react";

type Canal = {
  nombre_grupo: string;
};

type Props = {
  value: string;
  onChange: (value: string) => void;
  supervision?: string;
};

export default function CanalFilter({
  value,
  onChange,
  supervision = "todo",
}: Props) {

  const [canales, setCanales] = useState<Canal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {

    const controller = new AbortController();

    const fetchCanales = async () => {
      try {
        setLoading(true);
        setError("");

        const res = await fetch(
          `/api/canales?supervision=${encodeURIComponent(supervision)}`,
          { signal: controller.signal }
        );

        if (!res.ok) {
          throw new Error("Error al cargar canales");
        }

        const data: Canal[] = await res.json();

        setCanales(data);

      } catch (err) {

        if (!controller.signal.aborted) {
          setError("Error al cargar canales");
        }

      } finally {

        if (!controller.signal.aborted) {
          setLoading(false);
        }

      }
    };

    fetchCanales();

    return () => controller.abort();

  }, [supervision]);

  // Restablecer el canal si no pertenece
  // a la supervisión seleccionada.

  useEffect(() => {

    if (
      !loading &&
      !error &&
      value &&
      !canales.some((c) => c.nombre_grupo === value)
    ) {
      onChange("");
    }

  }, [canales, value, loading, error, onChange]);

  if (loading) return <p>Cargando canales...</p>;
  if (error) return <p>{error}</p>;

  return (
    <div style={{ marginBottom: "1rem" }}>

      <label
        style={{
          display: "block",
          marginBottom: "0.5rem",
        }}
      >
      </label>

      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        style={{
          padding: "8px",
          borderRadius: "6px",
          border: "1px solid #ccc",
          minWidth: "220px",
        }}
      >
        <option value="">Todos los Canales</option>

        {canales.map((c) => (
          <option
            key={c.nombre_grupo}
            value={c.nombre_grupo}
          >
            {c.nombre_grupo}
          </option>
        ))}
      </select>

    </div>
  );
}