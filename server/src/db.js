import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import { isTemporaryDatabaseError } from './utils.js';

// Test runs must receive their explicit isolated config and never inherit project .env.
if (process.env.NODE_ENV !== 'test') {
  dotenv.config({ path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../.env') });
}

const positiveInteger = (value, fallback) => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
};

const connectionLimit = positiveInteger(process.env.DB_CONNECTION_LIMIT, 10);
const idleTimeout = positiveInteger(process.env.DB_IDLE_TIMEOUT_MS, 60000);
const connectTimeout = positiveInteger(process.env.DB_CONNECT_TIMEOUT_MS, 10000);
const keepAliveInitialDelay = positiveInteger(process.env.DB_KEEP_ALIVE_DELAY_MS, 10000);

let ssl;
if (process.env.DB_SSL === 'true') {
  ssl = {
    minVersion: 'TLSv1.2',
    rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false',
  };
  if (process.env.DB_SSL_CA) {
    ssl.ca = process.env.DB_SSL_CA.startsWith('-----BEGIN')
      ? process.env.DB_SSL_CA
      : fs.readFileSync(process.env.DB_SSL_CA, 'utf8');
  }
}

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: positiveInteger(process.env.DB_PORT, 4000),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit,
  maxIdle: connectionLimit,
  idleTimeout,
  queueLimit: 0,
  connectTimeout,
  enableKeepAlive: true,
  keepAliveInitialDelay,
  ssl,
  dateStrings: true,
});

pool.on('connection', (connection) => {
  connection.on('error', (err) => {
    if (isTemporaryDatabaseError(err)) {
      console.error(`Database connection interrupted (${err.code}).`);
    }
  });
});

export default pool;

export async function testConnection() {
  const conn = await pool.getConnection();
  try {
    const [rows] = await conn.query('SELECT VERSION() AS version, DATABASE() AS db');
    return rows[0];
  } finally {
    conn.release();
  }
}

export async function queryWithDatabaseRetry(sql, params = [], db = pool, retries = 1) {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await db.query(sql, params);
    } catch (err) {
      lastError = err;
      if (!isTemporaryDatabaseError(err) || attempt === retries) throw err;
      await new Promise((resolve) => setTimeout(resolve, 100 * (attempt + 1)));
    }
  }
  throw lastError;
}
