import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

export async function POST(request) {
  try {
    const body = await request.json();
    const { pregunta, temperatura, luz, humedad } = body;

    const { data: historial } = await supabase
      .from("sensor_readings")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(10);

    const prompt = `
Eres un asistente para un sistema IoT con ESP32, sensores analógicos y MQTT.

Datos actuales:
- Temperatura: ${temperatura ?? "sin dato"} °C
- Luz: ${luz ?? "sin dato"}
- Humedad: ${humedad ?? "sin dato"} %

Últimas mediciones registradas:
${JSON.stringify(historial, null, 2)}

Pregunta del usuario:
${pregunta}

Responde en español, de forma clara y útil.
No inventes mediciones.
Si los datos son insuficientes, dilo.
Da recomendaciones simples relacionadas con temperatura, luz o humedad.
`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${process.env.GEMINI_API_KEY}`,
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

    const respuesta =
      result?.candidates?.[0]?.content?.parts?.[0]?.text ||
      "No se recibió respuesta válida de Gemini.";

    return Response.json({
      ok: true,
      respuesta,
    });
  } catch (error) {
    return Response.json(
      { ok: false, respuesta: "Error consultando Gemini." },
      { status: 500 }
    );
  }
}