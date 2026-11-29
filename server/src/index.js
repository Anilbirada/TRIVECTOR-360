import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import router from './routes.js';
import { pool } from './db.js';
import { runMigrations } from './migrate.js';
import { runEnterpriseSeed } from './seedEnterprise.js';
import { runDemoSeed } from './seedDemo.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// Security headers (allow SPA assets and embedded previews)
app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false
}));

// CORS Configuration
const allowedOrigins = process.env.CLIENT_URL ? process.env.CLIENT_URL.split(',').map(s => s.trim()) : ['http://localhost:5173', 'http://localhost:3000'];
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin) || process.env.NODE_ENV !== 'production') {
      return callback(null, true);
    }
    return callback(null, true);
  },
  credentials: true
}));

app.use(express.json({ limit: '10mb' }));
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// Rate limiting for auth (active in production to protect against brute-force)
if (process.env.NODE_ENV === 'production') {
  app.use('/api/auth/login', rateLimit({ windowMs: 15 * 60 * 1000, max: 100 }));
}

// REST API routes
app.use('/api', router);

// Serve Frontend Static Build if present (Unified Single-Service Deployment on Render)
const clientDistPath = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(clientDistPath)) {
  app.use(express.static(clientDistPath));

  // SPA fallback for client-side routing
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) {
      return next();
    }
    res.sendFile(path.join(clientDistPath, 'index.html'));
  });
}

// Global error handler
app.use((err, _req, res, _next) => {
  console.error('Unhandled Server Error:', err);
  res.status(500).json({
    error: 'Internal server error',
    detail: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
});

// Auto-Bootstrap Database for Render / Production
async function bootstrapDatabase() {
  try {
    const checkTable = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'public' AND table_name = 'users'
      );
    `);

    if (!checkTable.rows[0]?.exists) {
      console.log('🔄 First boot on Render / Cloud: Running database migrations...');
      await runMigrations();
      console.log('🌱 Seeding enterprise base data & roles...');
      await runEnterpriseSeed();
      console.log('🌱 Seeding complete industrial demo dataset...');
      await runDemoSeed();
    } else {
      // Ensure admin@trivector.com exists with Admin@123
      const checkAdmin = await pool.query(
        `SELECT id FROM users WHERE lower(email) = 'admin@trivector.com' LIMIT 1`
      );
      if (!checkAdmin.rows.length) {
        console.log('🌱 admin@trivector.com missing: auto-seeding demo credentials...');
        await runDemoSeed();
      }
    }
    console.log('✅ Database verified and ready.');
  } catch (err) {
    console.warn('⚠️ Database auto-bootstrap notice:', err.message);
  }
}

const port = process.env.PORT || 5000;
bootstrapDatabase().finally(() => {
  app.listen(port, () => console.log(`🚀 Trivector 360 Enterprise API running on port ${port}`));
});

export default app;
