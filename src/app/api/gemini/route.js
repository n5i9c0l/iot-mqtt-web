import pool from "@/lib/db";

export async function POST(request) {
  try {
    const body = await request.json();

    const {
      pregunta,
      temperatura,
      temperatura_dht,
      temperatura_digital,
      luz,
      humedad,
    } = body;

    if (!process.env.GEMINI_API_KEY) {
      return Response.json(
        {
          ok: false,
          respuesta: "Falta configurar GEMINI_API_KEY en el archivo .env.local.",
        },
        { status: 500 }
      );
    }

    const historialResult = await pool.query(
      `
      SELECT *
      FROM sensor_readings
      ORDER BY created_at DESC
      LIMIT 10
      `
    );

    const historial = historialResult.rows;

    const prompt = `
Eres un asistente para un sistema IoT con ESP32, sensores, Mosquitto MQTT y PostgreSQL.

Datos actuales:
- Temperatura promedio: ${temperatura ?? "sin dato"} °C
- Temperatura DHT11: ${temperatura_dht ?? "sin dato"} °C
- Temperatura digital: ${temperatura_digital ?? "sin dato"} °C
- Luz: ${luz ?? "sin dato"}
- Humedad: ${humedad ?? "sin dato"} %

Últimas mediciones registradas en PostgreSQL:
${JSON.stringify(historial, null, 2)}

Pregunta del usuario:
${pregunta || "Dame una recomendación general con los datos actuales."}

Responde en español, claro y breve.
No inventes mediciones.
Da una recomendación práctica usando temperatura, luz y humedad.
`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${process.env.GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [{ text: prompt }],
            },
          ],
        }),
      }
    );

    const result = await response.json();

    console.log("RESPUESTA COMPLETA DE GEMINI:");
    console.log(JSON.stringify(result, null, 2));

    if (!response.ok) {
      return Response.json(
        {
          ok: false,
          respuesta:
            result?.error?.message ||
            "Gemini devolvió un error. Revisa la API key, cuota o modelo.",
        },
        { status: response.status }
      );
    }

    const respuesta =
      result?.candidates?.[0]?.content?.parts
        ?.map((part) => part.text)
        .join("\n")
        .trim();

    if (!respuesta) {
      const motivo =
        result?.promptFeedback?.blockReason ||
        result?.candidates?.[0]?.finishReason ||
        "No se encontró texto en la respuesta.";

      return Response.json({
        ok: false,
        respuesta: `Gemini respondió, pero no devolvió texto válido. Motivo: ${motivo}`,
      });
    }

    return Response.json({
      ok: true,
      respuesta,
    });
  } catch (error) {
    console.error("Error consultando Gemini:", error);

    return Response.json(
      {
        ok: false,
        respuesta: "Error interno consultando Gemini. Revisa la terminal de Next.js.",
      },
      { status: 500 }
    );
  }
}