import sql from "mssql";

const config = {
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  server: process.env.DB_SERVER,
  database: process.env.DB_NAME,
  port: Number(process.env.DB_PORT),

  connectionTimeout: 60000,
  requestTimeout: 60000,

  options: {
    encrypt: false,
    trustServerCertificate: true,
  },
};

/**
 * Obtiene la conexión a SQL Server.
 *
 * @returns {Promise<import("mssql").ConnectionPool>}
 */
export async function getConnection() {
  try {
    const pool = await sql.connect(config);
    return pool;
  } catch (error) {
    console.error("Error conexión SQL Server:", error);
    throw error;
  }
}