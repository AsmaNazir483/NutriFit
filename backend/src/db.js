import pg from 'pg';
import { config } from './config.js';

// Return numbers as JS numbers and dates as plain 'YYYY-MM-DD' strings (no timezone shifting).
pg.types.setTypeParser(1700, v => (v === null ? null : parseFloat(v))); // NUMERIC
pg.types.setTypeParser(20, v => (v === null ? null : parseInt(v, 10)));  // BIGINT (COUNT)
pg.types.setTypeParser(1082, v => v);                                     // DATE

export const pool = new pg.Pool({
  connectionString: config.databaseUrl,
  ssl: config.databaseSsl ? { rejectUnauthorized: false } : undefined,
  max: 10,
});

export const query = (text, params) => pool.query(text, params);
