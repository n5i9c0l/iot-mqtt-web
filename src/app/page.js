"use client";

import { useEffect, useRef, useState } from "react";
import mqtt from "mqtt";

export default function Home() {
  const [connected, setConnected] = useState(false);
  const [temperatura, setTemperatura] = useState(null);
  const [luz, setLuz] = useState(null);
  const [humedad, setHumedad] = useState(null);
  const [estado, setEstado] = useState("Sin conexión");
  const [historial, setHistorial] = useState([]);
  const [pregunta, setPregunta] = useState("");
  const [respuesta, setRespuesta] = useState("");
  const [loading, setLoading] = useState(false);
  const [ledEncendido, setLedEncendido] = useState(false);

  function obtenerEstiloTemperatura() {
    if (temperatura === null || temperatura === undefined) {
      return {
        contenedor: "bg-[#B3FFE6] text-[#02451D] border-[#7decc8]",
        texto: "text-[#02451D]",
        etiqueta: "TEMPERATURA MEDIA",
      };
    }

    const temp = Number(temperatura);

    if (temp > 30) {
      return {
        contenedor: "bg-red-500 text-white border-red-300",
        texto: "text-white",
        etiqueta: "TEMPERATURA ALTA",
      };
    }

    if (temp < 18) {
      return {
        contenedor: "bg-sky-400 text-white border-sky-200",
        texto: "text-white",
        etiqueta: "TEMPERATURA FRÍA",
      };
    }

    return {
      contenedor: "bg-[#B3FFE6] text-[#02451D] border-[#7decc8]",
      texto: "text-[#02451D]",
      etiqueta: "TEMPERATURA MEDIA",
    };
  }

  const estiloTemp = obtenerEstiloTemperatura();

  const clientRef = useRef(null);
  const ultimoGuardadoRef = useRef(0);

  useEffect(() => {
    const client = mqtt.connect(process.env.NEXT_PUBLIC_MQTT_HOST, {
      clientId: "web_iot_" + Math.random().toString(16).slice(2),
      username: process.env.NEXT_PUBLIC_MQTT_USER,
      password: process.env.NEXT_PUBLIC_MQTT_PASSWORD,
      clean: true,
      connectTimeout: 5000,
      reconnectPeriod: 3000,
    });

    clientRef.current = client;

    client.on("connect", () => {
      setConnected(true);
      setEstado("Conectado a EMQX Cloud");

      client.subscribe("esp32/sensores");
      client.subscribe("esp32/estado");
    });

    client.on("message", async (topic, message) => {
      const texto = message.toString();

      if (topic === "esp32/estado") {
        setEstado(texto);

        if (texto.toLowerCase().includes("encendido")) {
          setLedEncendido(true);
        }

        if (texto.toLowerCase().includes("apagado")) {
          setLedEncendido(false);
        }
      }

      if (topic === "esp32/sensores") {
        try {
          const data = JSON.parse(texto);

          setTemperatura(data.temperatura);
          setLuz(data.luz);
          setHumedad(data.humedad);

          const ahora = Date.now();

          if (ahora - ultimoGuardadoRef.current > 10000) {
            ultimoGuardadoRef.current = ahora;

            await fetch("/api/sensores", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                device_id: "esp32_01",
                temperatura: data.temperatura,
                luz: data.luz,
                humedad: data.humedad,
              }),
            });

            cargarHistorial();
          }
        } catch (error) {
          console.error("Mensaje MQTT inválido:", texto);
        }
      }
    });

    client.on("error", () => {
      setEstado("Error de conexión MQTT");
    });

    client.on("close", () => {
      setConnected(false);
    });

    cargarHistorial();

    return () => {
      client.end();
    };
  }, []);

  async function cargarHistorial() {
    const res = await fetch("/api/sensores");
    const data = await res.json();

    if (data.ok) {
      setHistorial(data.data);
    }
  }

  function alternarLed() {
    if (clientRef.current && connected) {
      const comando = ledEncendido ? "OFF" : "ON";
      clientRef.current.publish("esp32/led", comando);
      setLedEncendido(!ledEncendido);
    }
  }

  async function preguntarGemini() {
    setLoading(true);
    setRespuesta("");

    const res = await fetch("/api/gemini", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        pregunta,
        temperatura,
        luz,
        humedad,
      }),
    });

    const data = await res.json();

    setRespuesta(data.respuesta || "No se pudo obtener respuesta.");
    setLoading(false);
  }

  return (
    <main className="min-h-screen bg-[#01190A] text-white p-6">
      <div className="max-w-7xl mx-auto space-y-4">
        <div className="text-center text-white space-y-2 py-10 px-0 max-w-4xl mx-auto">
          <h1 className="text-3xl md:text-4xl font-black tracking-wide uppercase leading-tight">
            SISTEMA IOT CON MQTT + GEMINI
          </h1>

          <p className="text-xl md:text-2xl font-semibold uppercase">
            Estado MQTT:{" "}
            <span className={connected ? "text-emerald-400" : "text-red-400"}>
              {connected ? "CONECTADO" : "DESCONECTADO"}
            </span>
          </p>

          <p className="text-base md:text-lg font-medium">{estado}</p>
        </div>

        <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div
            className={`${estiloTemp.contenedor} min-h-52 rounded-3xl p-6 border-2 shadow-lg flex flex-col items-center justify-center text-center hover:scale-105 hover:shadow-2xl transition-all duration-300`}
          >
            <h2 className="text-xl font-black uppercase tracking-wide">
              {estiloTemp.etiqueta}
            </h2>

            <p className={`text-6xl font-black mt-4 ${estiloTemp.texto}`}>
              {temperatura !== null ? `${temperatura} °C` : "--"}
            </p>
          </div>

          <div className="bg-[#B3FFE6] text-[#02451D] min-h-52 rounded-3xl p-6 border-2 border-[#7decc8] shadow-lg flex flex-col items-center justify-center text-center hover:bg-cyan-300 hover:text-slate-950 hover:scale-105 hover:shadow-2xl transition-all duration-300">
            <h2 className="text-xl font-black uppercase tracking-wide">LUZ</h2>

            <p className="text-6xl font-black mt-4">{luz !== null ? luz : "--"}</p>
          </div>

          <div className="bg-[#B3FFE6] text-[#02451D] min-h-52 rounded-3xl p-6 border-2 border-[#7decc8] shadow-lg flex flex-col items-center justify-center text-center hover:bg-emerald-300 hover:text-slate-950 hover:scale-105 hover:shadow-2xl transition-all duration-300">
            <h2 className="text-xl font-black uppercase tracking-wide">HUMEDAD</h2>

            <p className="text-6xl font-black mt-4">
              {humedad !== null ? `${humedad} %` : "--"}
            </p>
          </div>
        </section>

        <section className="grid grid-cols-1 xl:grid-cols-[1.2fr_0.8fr] gap-6">
          <div className="space-y-6">
            <section className="bg-[#B3FFE6] text-[#02451D] rounded-3xl p-8 shadow-lg border border-[#7decc8] hover:scale-[1.01] hover:shadow-2xl transition-all duration-300">
              <div className="space-y-6 flex flex-col items-center justify-center text-center">
                <h2 className="text-2xl font-black uppercase mb-2">
                  CONSULTAR A GEMINI
                </h2>

                <p className="text-slate-700 font-medium">
                  Pregunta algo relacionado con la temperatura, luz o humedad actual.
                  La IA usará los datos recibidos desde el ESP32 para darte una recomendación.
                </p>

                <div className="w-full">
                  <textarea
                    value={pregunta}
                    onChange={(e) => setPregunta(e.target.value)}
                    placeholder="Ej: ¿La temperatura y luz actuales son adecuadas?"
                    className="w-full h-40 p-4 rounded-2xl bg-white text-[#02451D] outline-none border-2 border-[#7decc8] focus:border-emerald-500"
                  />
                </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    onClick={() =>
                      setPregunta("¿La temperatura actual es adecuada para el ambiente?")
                    }
                    className="px-5 py-3 rounded-2xl bg-white text-[#02451D] font-black uppercase border-2 border-[#7decc8] hover:bg-slate-900 hover:text-[#B3FFE6] hover:scale-105 transition-all duration-300"
                  >
                    Temperatura
                  </button>

                  <button
                    onClick={() =>
                      setPregunta("¿El nivel de luz actual es alto, bajo o normal?")
                    }
                    className="px-5 py-3 rounded-2xl bg-white text-[#02451D] font-black uppercase border-2 border-[#7decc8] hover:bg-slate-900 hover:text-[#B3FFE6] hover:scale-105 transition-all duration-300"
                  >
                    Luz
                  </button>

                  <button
                    onClick={() =>
                      setPregunta("Dame una recomendación usando temperatura, luz y humedad.")
                    }
                    className="px-5 py-3 rounded-2xl bg-white text-[#02451D] font-black uppercase border-2 border-[#7decc8] hover:bg-slate-900 hover:text-[#B3FFE6] hover:scale-105 transition-all duration-300"
                  >
                    Recomendación
                  </button>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <button
  onClick={preguntarGemini}
  disabled={loading}
  className="mt-6 px-10 py-4 rounded-2xl bg-slate-900 text-[#B3FFE6] font-black uppercase text-lg shadow-lg transition-all duration-300 ease-in-out hover:bg-emerald-700 hover:text-white hover:scale-105 active:scale-90 disabled:bg-slate-500 disabled:hover:scale-100 disabled:active:scale-100"
>
  {loading ? "CONSULTANDO..." : "PREGUNTAR A LA IA"}
</button>

                  <div className="text-slate-500 font-semibold">
                    {respuesta ? "Respuesta lista" : "Aquí aparecerá la respuesta de Gemini."}
                  </div>
                </div>

                <div className="min-h-40 p-6 rounded-2xl bg-white text-[#02451D] whitespace-pre-wrap border-2 border-[#7decc8] shadow-inner">
                  {respuesta ? (
                    <p className="text-lg font-medium leading-relaxed">{respuesta}</p>
                  ) : (
                    <p className="text-slate-500 font-semibold">
                      Aquí aparecerá la respuesta de Gemini.
                    </p>
                  )}
                </div>
              </div>
            </section>
          </div>

          <div className="space-y-6">
            <section className="bg-[#B3FFE6] text-[#02451D] rounded-3xl p-8 shadow-lg border border-[#7decc8] hover:scale-[1.01] hover:shadow-2xl transition-all duration-300">
              <div className="min-h-48 flex flex-col items-center justify-center text-center">
                <h2 className="text-2xl font-black uppercase mb-5">
                  CONTROL LED
                </h2>

                <button
  onClick={alternarLed}
  className={`px-12 py-5 rounded-2xl font-black uppercase text-xl shadow-lg transition-all duration-300 ease-in-out hover:scale-105 active:scale-90 ${
    ledEncendido
      ? "bg-red-500 text-white hover:bg-red-600"
      : "bg-emerald-600 text-white hover:bg-emerald-700"
  }`}
>
  {ledEncendido ? "APAGAR" : "ENCENDER"}
</button>

                <p className="mt-5 font-black uppercase">
                  Estado actual: {ledEncendido ? "LED ENCENDIDO" : "LED APAGADO"}
                </p>
              </div>
            </section>

            <section className="bg-[#B3FFE6] text-[#02451D] rounded-3xl p-8 shadow-lg border border-[#7decc8] hover:scale-[1.01] hover:shadow-2xl transition-all duration-300">
              <h2 className="text-2xl font-black uppercase text-center mb-5">
                ÚLTIMAS MEDICIONES
              </h2>

              <div className="overflow-x-auto">
                <table className="w-full text-center text-sm bg-white rounded-2xl overflow-hidden">
                  <thead className="bg-slate-900 text-[#B3FFE6] uppercase">
                    <tr>
                      <th className="p-3">FECHA</th>
                      <th className="p-3">TEMP.</th>
                      <th className="p-3">LUZ</th>
                      <th className="p-3">HUMEDAD</th>
                    </tr>
                  </thead>

                  <tbody>
                    {historial.map((item) => (
                      <tr
                        key={item.id}
                        className="border-t border-slate-200 hover:bg-[#B3FFE6] transition-colors"
                      >
                        <td className="p-3">
                          {new Date(item.created_at).toLocaleString()}
                        </td>
                        <td className="p-3">{item.temperatura}</td>
                        <td className="p-3">{item.luz}</td>
                        <td className="p-3">{item.humedad}</td>
                      </tr>
                    ))}

                    {historial.length === 0 && (
                      <tr>
                        <td className="p-4 text-slate-500" colSpan="4">
                          NO HAY DATOS TODAVÍA.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </section>
      </div>
    </main>
  );
}