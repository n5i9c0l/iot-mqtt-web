import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

export async function POST(request) {
  try {
    const body = await request.json();

    const { device_id, temperatura, luz, humedad } = body;

    const { data, error } = await supabase
      .from("sensor_readings")
      .insert([
        {
          device_id: device_id || "esp32_01",
          temperatura,
          luz,
          humedad,
        },
      ])
      .select();

    if (error) {
      return Response.json(
        { ok: false, error: error.message },
        { status: 500 }
      );
    }

    return Response.json({
      ok: true,
      data,
    });
  } catch (error) {
    return Response.json(
      { ok: false, error: "Error guardando sensores" },
      { status: 500 }
    );
  }
}

export async function GET() {
  try {
    const { data, error } = await supabase
      .from("sensor_readings")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(20);

    if (error) {
      return Response.json(
        { ok: false, error: error.message },
        { status: 500 }
      );
    }

    return Response.json({
      ok: true,
      data,
    });
  } catch (error) {
    return Response.json(
      { ok: false, error: "Error obteniendo sensores" },
      { status: 500 }
    );
  }
}