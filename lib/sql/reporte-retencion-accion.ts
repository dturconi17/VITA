
export const queryContactosAccion = `
WITH ClientesSeleccionados AS (
    SELECT DISTINCT
        LTRIM(RTRIM(codigo_cliente)) AS codigo_cliente
    FROM OPENJSON(@codigos)
    WITH (
        codigo_cliente VARCHAR(15) '$'
    )
    WHERE codigo_cliente IS NOT NULL
)

SELECT
    c.codigo_cliente AS codigo_cliente_historico,

    m.codigo_cliente_nuevo,
    m.codigo_cliente_antiguo,
    m.nombre_cliente AS nombre_farmacia,
    m.telefono,
    m.direccion,
    m.nit,

    CASE
        WHEN m.codigo_cliente_nuevo IS NULL THEN 0
        ELSE 1
    END AS tiene_contacto,

    CASE
        WHEN NULLIF(LTRIM(RTRIM(m.telefono)), '') IS NULL
            THEN 0
        ELSE 1
    END AS tiene_telefono

FROM ClientesSeleccionados c

LEFT JOIN sales.maestro_contactos_farmacias m
    ON c.codigo_cliente = m.codigo_cliente_antiguo

ORDER BY
    c.codigo_cliente,
    m.nombre_cliente,
    m.codigo_cliente_nuevo;
`;
