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

    if (
      numeroValido(tempDigital) &&
      Number(tempDigital) !== -127 &&
      Number(tempDigital) !== 0
    ) {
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

  function obtenerEstiloPorTemperatura(valor, tituloBase = "TEMPERATURA") {
    if (valor === null || valor === undefined || valor === "--") {
      return {
        contenedor:
          "bg-slate-800/80 text-slate-200 border-slate-600 shadow-slate-950/40",
        texto: "text-slate-100",
        etiqueta: tituloBase,
        descripcion: "Sin datos disponibles",
        icono: "🌡️",
        barra: "from-slate-500 to-slate-700",
        chip: "bg-slate-700/80 text-slate-100 border-slate-500",
      };
    }

    const temp = Number(valor);

    if (temp < 18) {
      return {
        contenedor:
          "bg-gradient-to-br from-sky-500 to-blue-700 text-white border-sky-300 shadow-blue-950/50",
        texto: "text-white",
        etiqueta: `${tituloBase} FRÍA`,
        descripcion: "Ambiente frío",
        icono: "❄️",
        barra: "from-sky-300 to-blue-500",
        chip: "bg-white/20 text-white border-white/30",
      };
    }

    if (temp > 30) {
      return {
        contenedor:
          "bg-gradient-to-br from-red-500 to-rose-700 text-white border-red-300 shadow-red-950/50",
        texto: "text-white",
        etiqueta: `${tituloBase} ALTA`,
        descripcion: "Ambiente caliente",
        icono: "🔥",
        barra: "from-orange-300 to-red-500",
        chip: "bg-white/20 text-white border-white/30",
      };
    }

    return {
      contenedor:
        "bg-gradient-to-br from-emerald-500 to-green-700 text-white border-emerald-300 shadow-emerald-950/50",
      texto: "text-white",
      etiqueta: `${tituloBase} NORMAL`,
      descripcion: "Ambiente adecuado",
      icono: "✅",
      barra: "from-emerald-300 to-green-500",
      chip: "bg-white/20 text-white border-white/30",
    };
  }

  function obtenerEstiloLuz(valor) {
    if (valor === null || valor === undefined) {
      return {
        contenedor:
          "bg-slate-800/80 text-slate-200 border-slate-600 shadow-slate-950/40",
        icono: "💡",
        descripcion: "Sin datos de luz",
        barra: "from-slate-500 to-slate-700",
      };
    }

    const nivel = Number(valor);

    if (nivel < 300) {
      return {
        contenedor:
          "bg-gradient-to-br from-indigo-500 to-blue-700 text-white border-indigo-300 shadow-indigo-950/50",
        icono: "🌙",
        descripcion: "Luz baja",
        barra: "from-indigo-300 to-blue-500",
      };
    }

    if (nivel > 700) {
      return {
        contenedor:
          "bg-gradient-to-br from-amber-400 to-orange-600 text-white border-amber-200 shadow-orange-950/50",
        icono: "☀️",
        descripcion: "Luz alta",
        barra: "from-yellow-200 to-orange-500",
      };
    }

    return {
      contenedor:
        "bg-gradient-to-br from-cyan-500 to-teal-700 text-white border-cyan-300 shadow-cyan-950/50",
      icono: "💡",
      descripcion: "Luz normal",
      barra: "from-cyan-300 to-teal-500",
    };
  }

  function obtenerEstiloHumedad(valor) {
    if (valor === null || valor === undefined) {
      return {
        contenedor:
          "bg-slate-800/80 text-slate-200 border-slate-600 shadow-slate-950/40",
        icono: "💧",
        descripcion: "Sin datos de humedad",
        barra: "from-slate-500 to-slate-700",
      };
    }

    const hum = Number(valor);

    if (hum < 30) {
      return {
        contenedor:
          "bg-gradient-to-br from-yellow-500 to-orange-600 text-white border-yellow-300 shadow-orange-950/50",
        icono: "🏜️",
        descripcion: "Ambiente seco",
        barra: "from-yellow-200 to-orange-500",
      };
    }

    if (hum > 70) {
      return {
        contenedor:
          "bg-gradient-to-br from-blue-500 to-cyan-700 text-white border-blue-300 shadow-blue-950/50",
        icono: "🌧️",
        descripcion: "Ambiente húmedo",
        barra: "from-blue-300 to-cyan-500",
      };
    }

    return {
      contenedor:
        "bg-gradient-to-br from-teal-500 to-emerald-700 text-white border-teal-300 shadow-emerald-950/50",
      icono: "💧",
      descripcion: "Humedad normal",
      barra: "from-teal-300 to-emerald-500",
    };
  }

  function obtenerPorcentajeTemperatura(valor) {
    if (!numeroValido(valor)) {
      return 0;
    }

    const temp = Number(valor);
    const min = 0;
    const max = 45;
    const porcentaje = ((temp - min) / (max - min)) * 100;

    if (porcentaje < 0) {
      return 0;
    }

    if (porcentaje > 100) {
      return 100;
    }

    return porcentaje;
  }

  function obtenerPorcentajeSimple(valor, maximo) {
    if (!numeroValido(valor)) {
      return 0;
    }

    const porcentaje = (Number(valor) / maximo) * 100;

    if (porcentaje < 0) {
      return 0;
    }

    if (porcentaje > 100) {
      return 100;
    }

    return porcentaje;
  }

  const estiloDHT = obtenerEstiloPorTemperatura(
    temperaturaDHT,
    "TEMPERATURA DHT11"
  );

  const estiloTemp = obtenerEstiloPorTemperatura(
    temperaturaPromedio,
    "TEMPERATURA PROMEDIO"
  );

  const estiloDigital = obtenerEstiloPorTemperatura(
    temperaturaDigital,
    "TEMPERATURA DS1820"
  );

  const estiloLuz = obtenerEstiloLuz(luz);
  const estiloHumedad = obtenerEstiloHumedad(humedad);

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

          setTemperaturaDHT(
            numeroValido(tempDHT) ? Number(tempDHT).toFixed(2) : null
          );

          setTemperaturaDigital(
            numeroValido(tempDigital)
              ? Number(tempDigital).toFixed(2)
              : null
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
    <main className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-cyan-950 text-white p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <section className="relative overflow-hidden bg-white/10 text-white rounded-[2rem] p-8 border border-white/10 shadow-2xl backdrop-blur hover:scale-[1.01] hover:shadow-cyan-950/50 transition-all duration-300">
          <div className="absolute -top-24 -right-24 h-72 w-72 rounded-full bg-cyan-400/20 blur-3xl"></div>
          <div className="absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-emerald-400/10 blur-3xl"></div>

          <div className="relative text-center flex flex-col items-center">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-cyan-400/10 px-5 py-2 border border-cyan-300/20 shadow-inner">
              <span
                className={`h-3 w-3 rounded-full ${
                  connected ? "bg-emerald-400 animate-pulse" : "bg-red-400"
                }`}
              ></span>

              <span className="text-sm font-black uppercase tracking-wide text-cyan-100">
                Panel en tiempo real
              </span>
            </div>

            <h1 className="text-4xl md:text-5xl font-black tracking-wide uppercase leading-tight">
              Sistema IoT con MQTT
            </h1>

            <p className="mt-2 text-xl font-black uppercase text-cyan-200">
              PostgreSQL + Gemini
            </p>

            <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4 w-full">
              <div className="rounded-3xl bg-slate-950/70 border border-white/10 p-5 shadow-xl">
                <p className="text-sm font-black uppercase text-slate-400">
                  Estado MQTT
                </p>

                <p
                  className={`mt-2 text-2xl font-black uppercase ${
                    connected ? "text-emerald-300" : "text-red-400"
                  }`}
                >
                  {connected ? "CONECTADO" : "DESCONECTADO"}
                </p>

                <p className="mt-2 text-sm text-slate-400">{estado}</p>
              </div>

              <div className="rounded-3xl bg-slate-950/70 border border-white/10 p-5 shadow-xl">
                <p className="text-sm font-black uppercase text-slate-400">
                  Promedio actual
                </p>

                <p className="mt-2 text-2xl font-black text-cyan-200">
                  {temperaturaPromedio !== null
                    ? `${temperaturaPromedio} °C`
                    : "--"}
                </p>

                <p className="mt-2 text-sm text-slate-400">
                  Guardado cada 10 segundos
                </p>
              </div>

              <div className="rounded-3xl bg-slate-950/70 border border-white/10 p-5 shadow-xl">
                <p className="text-sm font-black uppercase text-slate-400">
                  LED
                </p>

                <p
                  className={`mt-2 text-2xl font-black uppercase ${
                    ledEncendido ? "text-red-300" : "text-emerald-300"
                  }`}
                >
                  {ledEncendido ? "ENCENDIDO" : "APAGADO"}
                </p>

                <p className="mt-2 text-sm text-slate-400">
                  Control remoto desde MQTT
                </p>
              </div>
            </div>

            <div className="mt-6 max-w-4xl rounded-3xl bg-slate-950/70 px-6 py-5 shadow-inner border border-white/10">
              <h2 className="text-lg font-black uppercase mb-2 text-white">
                Resumen de la página web
              </h2>

              <p className="text-base font-medium text-slate-200 leading-relaxed">
                Esta página web monitorea en tiempo real los datos enviados por
                un ESP32 mediante MQTT. Recibe mediciones de temperatura, luz y
                humedad desde los sensores, muestra el estado del LED, permite
                encenderlo o apagarlo de forma remota, guarda el promedio de
                temperatura en PostgreSQL y usa Gemini para generar
                recomendaciones inteligentes basadas en las lecturas actuales.
              </p>
            </div>
          </div>
        </section>

        <section className="bg-white/10 rounded-[2rem] p-6 border border-white/10 shadow-2xl backdrop-blur">
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-6">
            <div>
              <p className="text-sm font-black uppercase tracking-[0.3em] text-cyan-300">
                Sensores térmicos
              </p>

              <h2 className="text-3xl font-black uppercase mt-2">
                Temperaturas en vivo
              </h2>

              <p className="text-slate-300 mt-2">
                Azul significa frío, verde normal y rojo caliente.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <span className="px-4 py-2 rounded-full bg-blue-500/20 border border-blue-300/30 text-blue-200 font-bold text-sm">
                ❄️ Frío
              </span>

              <span className="px-4 py-2 rounded-full bg-emerald-500/20 border border-emerald-300/30 text-emerald-200 font-bold text-sm">
                ✅ Normal
              </span>

              <span className="px-4 py-2 rounded-full bg-red-500/20 border border-red-300/30 text-red-200 font-bold text-sm">
                🔥 Caliente
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div
              className={`${estiloDHT.contenedor} relative overflow-hidden min-h-64 rounded-3xl p-6 border-2 shadow-xl flex flex-col justify-between hover:scale-105 hover:shadow-2xl transition-all duration-300`}
            >
              <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-white/20 blur-2xl"></div>

              <div>
                <div className="flex items-center justify-between gap-3">
                  <div className="text-5xl">{estiloDHT.icono}</div>

                  <span
                    className={`px-3 py-1 rounded-full border text-xs font-black uppercase ${estiloDHT.chip}`}
                  >
                    DHT11
                  </span>
                </div>

                <h2 className="mt-5 text-lg font-black uppercase tracking-wide">
                  {estiloDHT.etiqueta}
                </h2>

                <p className={`text-6xl font-black mt-4 ${estiloDHT.texto}`}>
                  {temperaturaDHT !== null ? `${temperaturaDHT}°` : "--"}
                </p>

                <p className="mt-2 text-sm font-bold uppercase opacity-90">
                  {estiloDHT.descripcion}
                </p>
              </div>

              <div className="mt-5">
                <div className="h-3 rounded-full bg-black/20 overflow-hidden">
                  <div
                    className={`h-full rounded-full bg-gradient-to-r ${estiloDHT.barra}`}
                    style={{
                      width: `${obtenerPorcentajeTemperatura(temperaturaDHT)}%`,
                    }}
                  ></div>
                </div>

                <p className="mt-2 text-xs font-bold uppercase opacity-80">
                  Nivel térmico del sensor
                </p>
              </div>
            </div>

            <div
              className={`${estiloTemp.contenedor} relative overflow-hidden min-h-64 rounded-3xl p-6 border-2 shadow-xl flex flex-col justify-between hover:scale-105 hover:shadow-2xl transition-all duration-300 ring-4 ring-white/10`}
            >
              <div className="absolute -right-12 -top-12 h-40 w-40 rounded-full bg-white/20 blur-2xl"></div>
              <div className="absolute -left-12 -bottom-12 h-40 w-40 rounded-full bg-black/10 blur-2xl"></div>

              <div>
                <div className="flex items-center justify-between gap-3">
                  <div className="text-6xl">{estiloTemp.icono}</div>

                  <span
                    className={`px-3 py-1 rounded-full border text-xs font-black uppercase ${estiloTemp.chip}`}
                  >
                    Promedio
                  </span>
                </div>

                <h2 className="mt-5 text-lg font-black uppercase tracking-wide">
                  {estiloTemp.etiqueta}
                </h2>

                <p className={`text-7xl font-black mt-4 ${estiloTemp.texto}`}>
                  {temperaturaPromedio !== null
                    ? `${temperaturaPromedio}°`
                    : "--"}
                </p>

                <p className="mt-2 text-sm font-bold uppercase opacity-90">
                  Guardada en PostgreSQL
                </p>
              </div>

              <div className="mt-5">
                <div className="h-3 rounded-full bg-black/20 overflow-hidden">
                  <div
                    className={`h-full rounded-full bg-gradient-to-r ${estiloTemp.barra}`}
                    style={{
                      width: `${obtenerPorcentajeTemperatura(
                        temperaturaPromedio
                      )}%`,
                    }}
                  ></div>
                </div>

                <p className="mt-2 text-xs font-bold uppercase opacity-80">
                  Promedio calculado entre sensores válidos
                </p>
              </div>
            </div>

            <div
              className={`${estiloDigital.contenedor} relative overflow-hidden min-h-64 rounded-3xl p-6 border-2 shadow-xl flex flex-col justify-between hover:scale-105 hover:shadow-2xl transition-all duration-300`}
            >
              <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-white/20 blur-2xl"></div>

              <div>
                <div className="flex items-center justify-between gap-3">
                  <div className="text-5xl">{estiloDigital.icono}</div>

                  <span
                    className={`px-3 py-1 rounded-full border text-xs font-black uppercase ${estiloDigital.chip}`}
                  >
                    DS1820
                  </span>
                </div>

                <h2 className="mt-5 text-lg font-black uppercase tracking-wide">
                  {estiloDigital.etiqueta}
                </h2>

                <p
                  className={`text-6xl font-black mt-4 ${estiloDigital.texto}`}
                >
                  {temperaturaDigital !== null
                    ? `${temperaturaDigital}°`
                    : "--"}
                </p>

                <p className="mt-2 text-sm font-bold uppercase opacity-90">
                  {estiloDigital.descripcion}
                </p>
              </div>

              <div className="mt-5">
                <div className="h-3 rounded-full bg-black/20 overflow-hidden">
                  <div
                    className={`h-full rounded-full bg-gradient-to-r ${estiloDigital.barra}`}
                    style={{
                      width: `${obtenerPorcentajeTemperatura(
                        temperaturaDigital
                      )}%`,
                    }}
                  ></div>
                </div>

                <p className="mt-2 text-xs font-bold uppercase opacity-80">
                  Nivel térmico del sensor
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div
            className={`${estiloLuz.contenedor} relative overflow-hidden min-h-56 rounded-[2rem] p-6 border-2 shadow-xl flex flex-col justify-between hover:scale-105 hover:shadow-2xl transition-all duration-300`}
          >
            <div className="absolute -right-12 -top-12 h-40 w-40 rounded-full bg-white/20 blur-2xl"></div>

            <div>
              <div className="flex items-center justify-between">
                <div className="text-6xl">{estiloLuz.icono}</div>

                <span className="px-4 py-2 rounded-full bg-white/20 border border-white/30 text-xs font-black uppercase">
                  Sensor de luz
                </span>
              </div>

              <h2 className="mt-5 text-xl font-black uppercase tracking-wide">
                Luz
              </h2>

              <p className="text-6xl font-black mt-4">
                {luz !== null ? luz : "--"}
              </p>

              <p className="mt-3 text-sm font-bold uppercase opacity-90">
                {estiloLuz.descripcion}
              </p>
            </div>

            <div className="mt-5">
              <div className="h-3 rounded-full bg-black/20 overflow-hidden">
                <div
                  className={`h-full rounded-full bg-gradient-to-r ${estiloLuz.barra}`}
                  style={{
                    width: `${obtenerPorcentajeSimple(luz, 1023)}%`,
                  }}
                ></div>
              </div>

              <p className="mt-2 text-xs font-bold uppercase opacity-80">
                Intensidad aproximada de iluminación
              </p>
            </div>
          </div>

          <div
            className={`${estiloHumedad.contenedor} relative overflow-hidden min-h-56 rounded-[2rem] p-6 border-2 shadow-xl flex flex-col justify-between hover:scale-105 hover:shadow-2xl transition-all duration-300`}
          >
            <div className="absolute -right-12 -top-12 h-40 w-40 rounded-full bg-white/20 blur-2xl"></div>

            <div>
              <div className="flex items-center justify-between">
                <div className="text-6xl">{estiloHumedad.icono}</div>

                <span className="px-4 py-2 rounded-full bg-white/20 border border-white/30 text-xs font-black uppercase">
                  Sensor DHT11
                </span>
              </div>

              <h2 className="mt-5 text-xl font-black uppercase tracking-wide">
                Humedad
              </h2>

              <p className="text-6xl font-black mt-4">
                {humedad !== null ? `${humedad}%` : "--"}
              </p>

              <p className="mt-3 text-sm font-bold uppercase opacity-90">
                {estiloHumedad.descripcion}
              </p>
            </div>

            <div className="mt-5">
              <div className="h-3 rounded-full bg-black/20 overflow-hidden">
                <div
                  className={`h-full rounded-full bg-gradient-to-r ${estiloHumedad.barra}`}
                  style={{
                    width: `${obtenerPorcentajeSimple(humedad, 100)}%`,
                  }}
                ></div>
              </div>

              <p className="mt-2 text-xs font-bold uppercase opacity-80">
                Porcentaje de humedad ambiental
              </p>
            </div>
          </div>
        </section>

        <section className="relative overflow-hidden bg-white/10 text-white rounded-[2rem] p-8 shadow-2xl border border-white/10 backdrop-blur hover:scale-[1.01] hover:shadow-cyan-950/50 transition-all duration-300">
          <div
            className={`absolute inset-0 opacity-20 ${
              ledEncendido
                ? "bg-gradient-to-br from-red-500 to-rose-800"
                : "bg-gradient-to-br from-emerald-500 to-cyan-800"
            }`}
          ></div>

          <div className="relative min-h-56 flex flex-col items-center justify-center text-center">
            <div
              className={`mb-5 h-20 w-20 rounded-full flex items-center justify-center shadow-2xl border ${
                ledEncendido
                  ? "bg-red-500/30 border-red-300/40 shadow-red-950/60"
                  : "bg-emerald-500/30 border-emerald-300/40 shadow-emerald-950/60"
              }`}
            >
              <div
                className={`h-10 w-10 rounded-full ${
                  ledEncendido
                    ? "bg-red-400 shadow-[0_0_40px_rgba(248,113,113,0.9)]"
                    : "bg-emerald-400 shadow-[0_0_40px_rgba(52,211,153,0.9)]"
                }`}
              ></div>
            </div>

            <p className="text-sm font-black uppercase tracking-[0.3em] text-cyan-200">
              Control remoto
            </p>

            <h2 className="text-3xl font-black uppercase mt-2 mb-6">
              Control LED
            </h2>

            <button
              onClick={alternarLed}
              className={`group relative overflow-hidden px-14 py-6 rounded-full font-black uppercase text-xl shadow-2xl transition-all duration-300 ease-in-out hover:scale-110 active:scale-95 border ${
                ledEncendido
                  ? "bg-gradient-to-r from-red-500 via-rose-600 to-red-700 text-white border-red-300/40 hover:shadow-red-950/80"
                  : "bg-gradient-to-r from-emerald-400 via-green-500 to-cyan-500 text-slate-950 border-emerald-200/50 hover:shadow-emerald-950/80"
              }`}
            >
              <span className="absolute inset-0 -translate-x-full bg-white/30 group-hover:translate-x-full transition-transform duration-700"></span>

              <span className="relative flex items-center gap-3">
                <span className="text-2xl">
                  {ledEncendido ? "🔴" : "🟢"}
                </span>

                {ledEncendido ? "APAGAR LED" : "ENCENDER LED"}
              </span>
            </button>

            <p className="mt-6 font-black uppercase text-slate-200">
              Estado actual:{" "}
              <span
                className={
                  ledEncendido ? "text-red-300" : "text-emerald-300"
                }
              >
                {ledEncendido ? "LED ENCENDIDO" : "LED APAGADO"}
              </span>
            </p>

            <p className="mt-2 max-w-2xl text-sm text-slate-300">
              El comando se publica por MQTT en el tópico del ESP32 para cambiar
              el estado físico del LED en tiempo real.
            </p>
          </div>
        </section>

        <section className="bg-white/10 text-white rounded-[2rem] p-8 shadow-2xl border border-white/10 backdrop-blur hover:scale-[1.01] hover:shadow-cyan-950/50 transition-all duration-300">
          <div className="flex flex-col items-center justify-center text-center">
            <div className="mb-4 h-16 w-16 rounded-2xl bg-gradient-to-br from-cyan-400 to-emerald-400 text-slate-950 flex items-center justify-center text-3xl shadow-xl">
              🤖
            </div>

            <p className="text-sm font-black uppercase tracking-[0.3em] text-cyan-300">
              Asistente inteligente
            </p>

            <h2 className="text-3xl font-black uppercase mt-2 mb-5">
              Consultar a Gemini
            </h2>

            <p className="max-w-2xl text-slate-200 font-medium mb-5">
              Pregunta algo relacionado con la temperatura promedio, los dos
              sensores, la luz o la humedad actual.
            </p>

            <div className="w-full max-w-3xl">
              <textarea
                value={pregunta}
                onChange={(e) => setPregunta(e.target.value)}
                placeholder="Ej: ¿La temperatura promedio actual es adecuada?"
                className="w-full h-32 p-5 rounded-3xl bg-slate-950/80 text-white outline-none border-2 border-white/10 focus:border-cyan-300 text-center placeholder:text-slate-500 shadow-inner resize-none"
              />
            </div>

            <div className="flex flex-wrap justify-center items-center gap-3 mt-5">
              <button
                onClick={() =>
                  setPregunta(
                    "Compara la temperatura del DHT11 con la temperatura digital y dime si son coherentes."
                  )
                }
                className="px-5 py-3 rounded-full bg-white/10 text-white font-black uppercase border border-white/10 hover:bg-cyan-300 hover:text-slate-950 hover:scale-105 active:scale-90 transition-all duration-300"
              >
                🌡️ Comparar temperaturas
              </button>

              <button
                onClick={() =>
                  setPregunta("¿El nivel de luz actual es alto, bajo o normal?")
                }
                className="px-5 py-3 rounded-full bg-white/10 text-white font-black uppercase border border-white/10 hover:bg-amber-300 hover:text-slate-950 hover:scale-105 active:scale-90 transition-all duration-300"
              >
                💡 Luz
              </button>

              <button
                onClick={() =>
                  setPregunta(
                    "Dame una recomendación usando temperatura promedio, luz y humedad."
                  )
                }
                className="px-5 py-3 rounded-full bg-white/10 text-white font-black uppercase border border-white/10 hover:bg-emerald-300 hover:text-slate-950 hover:scale-105 active:scale-90 transition-all duration-300"
              >
                ✅ Recomendación
              </button>
            </div>

            <button
              onClick={preguntarGemini}
              disabled={loading}
              className="group relative overflow-hidden mt-6 px-12 py-5 rounded-full bg-gradient-to-r from-cyan-400 via-emerald-400 to-lime-300 text-slate-950 font-black uppercase text-lg shadow-2xl transition-all duration-300 ease-in-out hover:scale-110 active:scale-95 disabled:from-slate-500 disabled:via-slate-600 disabled:to-slate-700 disabled:text-slate-300 disabled:hover:scale-100 disabled:active:scale-100"
            >
              <span className="absolute inset-0 -translate-x-full bg-white/40 group-hover:translate-x-full transition-transform duration-700"></span>

              <span className="relative">
                {loading ? "CONSULTANDO..." : "PREGUNTAR A LA IA"}
              </span>
            </button>

            <div className="w-full max-w-3xl mt-6">
              <h3 className="text-xl font-black uppercase mb-3">
                Respuesta de la IA
              </h3>

              <div className="min-h-44 p-6 rounded-3xl bg-slate-950/80 text-white whitespace-pre-wrap border-2 border-white/10 shadow-inner flex items-center justify-center text-center">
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

        <section className="bg-white/10 text-white rounded-[2rem] p-8 shadow-2xl border border-white/10 backdrop-blur hover:scale-[1.01] hover:shadow-cyan-950/50 transition-all duration-300">
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-6">
            <div>
              <p className="text-sm font-black uppercase tracking-[0.3em] text-cyan-300">
                Base de datos
              </p>

              <h2 className="text-3xl font-black uppercase mt-2">
                Últimas mediciones
              </h2>

              <p className="text-slate-300 mt-2">
                En PostgreSQL se guarda la temperatura promedio junto con luz y
                humedad.
              </p>
            </div>

            <div className="rounded-full bg-slate-950/70 px-5 py-3 border border-white/10">
              <span className="text-sm font-black uppercase text-cyan-200">
                {historial.length} registros cargados
              </span>
            </div>
          </div>

          <div className="overflow-x-auto rounded-3xl border border-white/10 shadow-inner">
            <table className="w-full text-center text-sm bg-slate-950/80 overflow-hidden">
              <thead className="bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 uppercase">
                <tr>
                  <th className="p-4">Fecha</th>
                  <th className="p-4">Temp. promedio</th>
                  <th className="p-4">Luz</th>
                  <th className="p-4">Humedad</th>
                </tr>
              </thead>

              <tbody>
                {historial.map((item) => (
                  <tr
                    key={item.id}
                    className="border-t border-white/10 hover:bg-cyan-400/10 transition-colors"
                  >
                    <td className="p-4 text-slate-300">
                      {new Date(item.created_at).toLocaleString()}
                    </td>

                    <td className="p-4 font-black text-cyan-200">
                      {item.temperatura !== null
                        ? `${item.temperatura} °C`
                        : "--"}
                    </td>

                    <td className="p-4 font-black text-amber-200">
                      {item.luz}
                    </td>

                    <td className="p-4 font-black text-emerald-200">
                      {item.humedad !== null ? `${item.humedad} %` : "--"}
                    </td>
                  </tr>
                ))}

                {historial.length === 0 && (
                  <tr>
                    <td className="p-6 text-slate-400" colSpan="4">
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