import pg from 'pg';
const { Pool } = pg;

const isRender = Boolean(process.env.RENDER || process.env.DATABASE_URL?.includes('render.com'));
const useSSL = process.env.NODE_ENV === 'production' || isRender || process.env.DATABASE_URL?.includes('sslmode=require');

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: useSSL ? { rejectUnauthorized: false } : false
});

export const query = (text, params) => pool.query(text, params);
