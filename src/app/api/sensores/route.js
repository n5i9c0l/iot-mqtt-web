import pool from "@/lib/db";

export async function POST(request) {
  try {
    const body = await request.json();

    const {
      device_id = "esp32_01",
      temperatura,
      luz,
      humedad,
    } = body;

    const result = await pool.query(
      `
      INSERT INTO sensor_readings 
      (device_id, temperatura, luz, humedad)
      VALUES ($1, $2, $3, $4)
      RETURNING *
      `,
      [device_id, temperatura, luz, humedad]
    );

    return Response.json({
      ok: true,
      data: result.rows[0],
    });
  } catch (error) {
    console.error("Error guardando sensores:", error);

    return Response.json(
      {
        ok: false,
        error: "Error guardando sensores en PostgreSQL",
      },
      { status: 500 }
    );
  }
}

export async function GET() {
  try {
    const result = await pool.query(
      `
      SELECT *
      FROM sensor_readings
      ORDER BY created_at DESC
      LIMIT 20
      `
    );

    return Response.json({
      ok: true,
      data: result.rows,
    });
  } catch (error) {
    console.error("Error obteniendo sensores:", error);

    return Response.json(
      {
        ok: false,
        error: "Error obteniendo sensores desde PostgreSQL",
      },
      { status: 500 }
    );
  }
}