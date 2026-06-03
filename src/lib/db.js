import pg from "pg";

const { Pool } = pg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

export async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS sensor_readings (
      id SERIAL PRIMARY KEY,
      device_id TEXT NOT NULL DEFAULT 'esp32_01',
      temperatura DOUBLE PRECISION,
      luz DOUBLE PRECISION,
      humedad DOUBLE PRECISION,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
}

initDb().catch((error) => {
  console.error("Error inicializando PostgreSQL:", error);
});

export default pool;