"use client";

import { useEffect, useRef, useState } from "react";
import mqtt from "mqtt";

export default function Home() {
  const [connected, setConnected] = useState(false);

  const [temperaturaPromedio, setTemperaturaPromedio] = useState(null);
  const [temperaturaDHT, setTemperaturaDHT] = useState(null);
  const [temperaturaDigital, setTemperaturaDigital] = useState(null);

  const [luz, setLuz] = useState(null);
  const [humedad, setHumedad] = useState(null);

  const [estado, setEstado] = useState("Sin conexión");
  const [historial, setHistorial] = useState([]);

  const [pregunta, setPregunta] = useState("");
  const [respuesta, setRespuesta] = useState("");
  const [loading, setLoading] = useState(false);

  const [ledEncendido, setLedEncendido] = useState(false);

  const clientRef = useRef(null);
  const ultimoGuardadoRef = useRef(0);

  function numeroValido(valor) {
    const n = Number(valor);
    return !isNaN(n) && isFinite(n);
  }

  function calcularPromedioTemperatura(tempDHT, tempDigital, tempGeneral) {
    const valores = [];

    if (numeroValido(tempDHT) && Number(tempDHT) !== 0) {
      valores.push(Number(tempDHT));
    }

    if (numeroValido(tempDigital) && Number(tempDigital) !== -127 && Number(tempDigital) !== 0) {
      valores.push(Number(tempDigital));
    }

    if (valores.length === 0 && numeroValido(tempGeneral)) {
      valores.push(Number(tempGeneral));
    }

    if (valores.length === 0) {
      return null;
    }

    const suma = valores.reduce((acc, valor) => acc + valor, 0);
    return Number((suma / valores.length).toFixed(2));
  }

  function obtenerEstiloTemperatura() {
    if (temperaturaPromedio === null || temperaturaPromedio === undefined) {
      return {
        contenedor: "bg-[#B3FFE6] text-slate-900 border-[#7decc8]",
        texto: "text-slate-900",
        etiqueta: "TEMPERATURA PROMEDIO",
      };
    }

    const temp = Number(temperaturaPromedio);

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
      contenedor: "bg-[#B3FFE6] text-slate-900 border-[#7decc8]",
      texto: "text-slate-900",
      etiqueta: "TEMPERATURA MEDIA",
    };
  }

  const estiloTemp = obtenerEstiloTemperatura();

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
      setEstado("Conectado al servidor MQTT");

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

          const tempDHT = data.temperatura_dht;
          const tempDigital = data.temperatura_digital;
          const tempGeneral = data.temperatura;

          const promedio = calcularPromedioTemperatura(
            tempDHT,
            tempDigital,
            tempGeneral
          );

          setTemperaturaDHT(numeroValido(tempDHT) ? Number(tempDHT).toFixed(2) : null);
          setTemperaturaDigital(
            numeroValido(tempDigital) ? Number(tempDigital).toFixed(2) : null
          );
          setTemperaturaPromedio(promedio);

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
                device_id: data.device_id || "esp32_01",
                temperatura: promedio,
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

    client.on("error", (error) => {
      console.error("Error MQTT:", error);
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
        temperatura: temperaturaPromedio,
        temperatura_dht: temperaturaDHT,
        temperatura_digital: temperaturaDigital,
        luz,
        humedad,
      }),
    });

    const data = await res.json();

    setRespuesta(data.respuesta || "No se pudo obtener respuesta.");
    setLoading(false);
  }

  return (
    <main className="min-h-screen bg-[#0F172A] text-white p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <section className="bg-[#0F172A] text-white rounded-3xl p-8 hover:scale-[1.01] hover:shadow-2xl transition-all duration-300">
          <div className="text-center flex flex-col items-center">
            <h1 className="text-4xl font-black tracking-wide uppercase">
              SISTEMA IOT CON MQTT + POSTGRESQL + GEMINI
            </h1>

            <p className="mt-4 text-lg font-semibold uppercase">
              Estado MQTT: {" "}
              <span className={connected ? "text-emerald-700" : "text-red-600"}>
                {connected ? "CONECTADO" : "DESCONECTADO"}
              </span>
            </p>

            <p className="mt-2 font-medium">{estado}</p>

            <div className="mt-6 max-w-4xl rounded-2xl bg-[#071226] px-6 py-5 shadow-inner">
              <h2 className="text-lg font-black uppercase mb-2 text-white">
                Resumen de la página web
              </h2>

              <p className="text-base font-medium text-slate-200 leading-relaxed">
                Esta página web monitorea en tiempo real los datos enviados por un ESP32
                mediante MQTT. Recibe mediciones de temperatura, luz y humedad desde los
                sensores, muestra el estado del LED, permite encenderlo o apagarlo de
                forma remota, guarda el promedio de temperatura en PostgreSQL y usa
                Gemini para generar recomendaciones inteligentes basadas en las lecturas
                actuales.
              </p>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="bg-[#F8FAFC] text-[#0F172A] min-h-52 rounded-3xl p-6 border-2 border-[#B3FFE6] shadow-lg flex flex-col items-center justify-center text-center hover:bg-[#B3FFE6] hover:scale-105 hover:shadow-2xl transition-all duration-300">
            <h2 className="text-xl font-black uppercase tracking-wide">
              TEMPERATURA
            </h2>

            <p className="text-6xl font-black mt-4">
              {temperaturaDHT !== null ? `${temperaturaDHT} °C` : "--"}
            </p>

            <p className="mt-3 text-sm font-bold uppercase">
              sensor dht11
            </p>
          </div>

          <div
            className={`${estiloTemp.contenedor} min-h-52 rounded-3xl p-6 border-2 shadow-lg flex flex-col items-center justify-center text-center hover:scale-105 hover:shadow-2xl transition-all duration-300`}
          >
            <h2 className="text-xl font-black uppercase tracking-wide">
              {estiloTemp.etiqueta}
            </h2>

            <p className={`text-6xl font-black mt-4 ${estiloTemp.texto}`}>
              {temperaturaPromedio !== null ? `${temperaturaPromedio} °C` : "--"}
            </p>

            <p className="mt-3 text-sm font-bold uppercase">
              Guardada en PostgreSQL
            </p>
          </div>

          <div className="bg-[#F8FAFC] text-[#0F172A] min-h-52 rounded-3xl p-6 border-2 border-[#B3FFE6] shadow-lg flex flex-col items-center justify-center text-center hover:bg-[#B3FFE6] hover:scale-105 hover:shadow-2xl transition-all duration-300">
            <h2 className="text-xl font-black uppercase tracking-wide">
              TEMPERATURA
            </h2>

            <p className="text-6xl font-black mt-4">
              {temperaturaDigital !== null ? `${temperaturaDigital} °C` : "--"}
            </p>

            <p className="mt-3 text-sm font-bold uppercase">
              sensor ds1820
            </p>
          </div>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="bg-[#F8FAFC] text-[#0F172A] min-h-52 rounded-3xl p-6 border-2 border-[#0F172A] shadow-lg flex flex-col items-center justify-center text-center hover:bg-cyan-300 hover:scale-105 hover:shadow-2xl transition-all duration-300">
            <h2 className="text-xl font-black uppercase tracking-wide">
              LUZ
            </h2>

            <p className="text-6xl font-black mt-4">
              {luz !== null ? luz : "--"}
            </p>
          </div>

          <div className="bg-[#F8FAFC] text-[#0F172A] min-h-52 rounded-3xl p-6 border-2 border-[#0F172A] shadow-lg flex flex-col items-center justify-center text-center hover:bg-emerald-300 hover:scale-105 hover:shadow-2xl transition-all duration-300">
            <h2 className="text-xl font-black uppercase tracking-wide">
              HUMEDAD
            </h2>

            <p className="text-6xl font-black mt-4">
              {humedad !== null ? `${humedad} %` : "--"}
            </p>
          </div>
        </section>

        <section className="bg-[#F8FAFC] text-[#0F172A] rounded-3xl p-8 shadow-lg border border-[#0F172A] hover:scale-[1.01] hover:shadow-2xl transition-all duration-300">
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

        <section className="bg-[#F8FAFC] text-[#0F172A] rounded-3xl p-8 shadow-lg border border-[#B3FFE6] hover:scale-[1.01] hover:shadow-2xl transition-all duration-300">
          <div className="flex flex-col items-center justify-center text-center">
            <h2 className="text-2xl font-black uppercase mb-5">
              CONSULTAR A GEMINI
            </h2>

            <p className="max-w-2xl text-slate-700 font-medium mb-5">
              Pregunta algo relacionado con la temperatura promedio, los dos sensores,
              la luz o la humedad actual.
            </p>

            <div className="w-full max-w-3xl">
              <textarea
                value={pregunta}
                onChange={(e) => setPregunta(e.target.value)}
                placeholder="Ej: ¿La temperatura promedio actual es adecuada?"
                className="w-full h-32 p-4 rounded-2xl bg-white text-slate-900 outline-none border-2 border-[#0F172A] focus:border-emerald-500 text-center"
              />
            </div>

            <div className="flex flex-wrap justify-center items-center gap-3 mt-5">
              <button
                onClick={() =>
                  setPregunta("Compara la temperatura del DHT11 con la temperatura digital y dime si son coherentes.")
                }
                className="px-5 py-3 rounded-2xl bg-white text-slate-900 font-black uppercase border-2 border-[#0F172A] hover:bg-slate-900 hover:text-[#B3FFE6] hover:scale-105 active:scale-90 transition-all duration-300"
              >
                Comparar temperaturas
              </button>

              <button
                onClick={() =>
                  setPregunta("¿El nivel de luz actual es alto, bajo o normal?")
                }
                className="px-5 py-3 rounded-2xl bg-white text-slate-900 font-black uppercase border-2 border-[#0F172A] hover:bg-slate-900 hover:text-[#B3FFE6] hover:scale-105 active:scale-90 transition-all duration-300"
              >
                Luz
              </button>

              <button
                onClick={() =>
                  setPregunta("Dame una recomendación usando temperatura promedio, luz y humedad.")
                }
                className="px-5 py-3 rounded-2xl bg-white text-slate-900 font-black uppercase border-2 border-[#0F172A] hover:bg-slate-900 hover:text-[#B3FFE6] hover:scale-105 active:scale-90 transition-all duration-300"
              >
                Recomendación
              </button>
            </div>

            <button
              onClick={preguntarGemini}
              disabled={loading}
              className="mt-6 px-10 py-4 rounded-2xl bg-slate-900 text-[#B3FFE6] font-black uppercase text-lg shadow-lg transition-all duration-300 ease-in-out hover:bg-emerald-700 hover:text-white hover:scale-105 active:scale-90 disabled:bg-slate-500 disabled:hover:scale-100 disabled:active:scale-100"
            >
              {loading ? "CONSULTANDO..." : "PREGUNTAR A LA IA"}
            </button>

            <div className="w-full max-w-3xl mt-6">
              <h3 className="text-xl font-black uppercase mb-3">
                RESPUESTA DE LA IA
              </h3>

              <div className="min-h-40 p-6 rounded-2xl bg-white text-slate-900 whitespace-pre-wrap border-2 border-[#0F172A] shadow-inner flex items-center justify-center text-center">
                {respuesta ? (
                  <p className="text-lg font-medium leading-relaxed">
                    {respuesta}
                  </p>
                ) : (
                  <p className="text-slate-500 font-semibold">
                    Aquí aparecerá la respuesta de Gemini.
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>

        <section className="bg-[#F8FAFC] text-[#0F172A] rounded-3xl p-8 shadow-lg border border-[#B3FFE6] hover:scale-[1.01] hover:shadow-2xl transition-all duration-300">
          <h2 className="text-2xl font-black uppercase text-center mb-5">
            ÚLTIMAS MEDICIONES
          </h2>

          <p className="text-center font-semibold mb-4">
            En la base de datos se guarda la temperatura promedio.
          </p>

          <div className="overflow-x-auto">
            <table className="w-full text-center text-sm bg-white rounded-2xl overflow-hidden">
              <thead className="bg-slate-900 text-[#B3FFE6] uppercase">
                <tr>
                  <th className="p-3">FECHA</th>
                  <th className="p-3">TEMP. PROMEDIO</th>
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
    </main>
  );
}