import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { pool } from './db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export async function runMigrations() {
  console.log('🔄 Checking and applying database migrations...');
  
  // 1. Base Schema
  const schemaPath = path.resolve(__dirname, '../db/schema.sql');
  if (fs.existsSync(schemaPath)) {
    const baseSchema = fs.readFileSync(schemaPath, 'utf-8');
    await pool.query(baseSchema);
    console.log('✅ Base enterprise schema verified.');
  }

  // 2. Enterprise Schema Migration
  const enterpriseMigrationPath = path.resolve(__dirname, '../db/migrations/001_enterprise_schema.sql');
  if (fs.existsSync(enterpriseMigrationPath)) {
    const enterpriseSchema = fs.readFileSync(enterpriseMigrationPath, 'utf-8');
    await pool.query(enterpriseSchema);
    console.log('✅ Enterprise modules schema verified.');
  }

  console.log('🚀 All database migrations completed successfully.');
}

// Allow direct execution
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runMigrations()
    .then(async () => {
      await pool.end();
      process.exit(0);
    })
    .catch((err) => {
      console.error('❌ Migration failed:', err);
      process.exit(1);
    });
}
