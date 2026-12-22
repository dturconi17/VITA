import { getConnection } from "@/lib/sqlserver";
import { queryFiltros } from "@/lib/sql/filtros/canales";

export async function GET(req: Request) {
  try {

    const { searchParams } = new URL(req.url);

    const supervision =
      searchParams.get("supervision") || "todo";

    const pool = await getConnection();

    const result = await pool
      .request()
      .query(queryFiltros(supervision));

    return Response.json(result.recordset);

  } catch (error: any) {

    console.error(error);

    return Response.json(
      { error: error.message },
      { status: 500 }
    );
  }
}