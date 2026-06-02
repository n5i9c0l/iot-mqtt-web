export async function POST(req) {
  try {
    const body = await req.json();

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
          respuesta: "Error: no se encontró la variable GEMINI_API_KEY.",
        },
        { status: 500 }
      );
    }

    const prompt = `
Eres un asistente para un sistema IoT con ESP32.

Datos actuales:
- Temperatura promedio: ${temperatura ?? "sin dato"} °C
- Temperatura DHT11: ${temperatura_dht ?? "sin dato"} °C
- Temperatura digital DS1820: ${temperatura_digital ?? "sin dato"} °C
- Luz: ${luz ?? "sin dato"}
- Humedad: ${humedad ?? "sin dato"} %

Pregunta del usuario:
${pregunta}

Responde de forma clara, breve y útil.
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
              parts: [
                {
                  text: prompt,
                },
              ],
            },
          ],
        }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();

      return Response.json(
        {
          ok: false,
          respuesta: "Gemini respondió con error: " + errorText,
        },
        { status: response.status }
      );
    }

    const data = await response.json();

    const respuesta =
      data?.candidates?.[0]?.content?.parts?.[0]?.text ||
      "Gemini no devolvió una respuesta válida.";

    return Response.json({
      ok: true,
      respuesta,
    });
  } catch (error) {
    console.error("Error en API Gemini:", error);

    return Response.json(
      {
        ok: false,
        respuesta:
          "No se pudo conectar con Gemini. Revisa tu internet, API key o endpoint.",
      },
      { status: 500 }
    );
  }
}