import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { Server as SocketIOServer } from 'socket.io';
import { createServer as createViteServer } from 'vite';
import { SESSION_COOKIE_NAME, verifyToken } from './src/server/auth.ts';
import { db, initDatabase } from './src/server/db.ts';
import { setSocketServer } from './src/server/realtime.ts';
import { createApiRouter } from './src/server/routes.ts';
import { seedDatabase } from './src/server/seed.ts';

const PORT = Number(process.env.PORT) || 3000;

function buildAllowedOrigins(): string[] {
  const defaults = [
    'https://zaplocal.vercel.app',
    'https://zaplocalowner.vercel.app',
    'http://localhost:5173',
    'http://localhost:3000',
    'http://127.0.0.1:5173',
    'http://127.0.0.1:3000',
  ];
  const envOrigins = [process.env.FRONTEND_URL, process.env.CORS_ORIGIN, process.env.APP_URL]
    .filter(Boolean)
    .flatMap((v) => String(v).split(','))
    .map((v) => v.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  return Array.from(new Set([...defaults, ...envOrigins]));
}

function isOriginAllowed(origin: string | undefined, allowedOrigins: string[]): boolean {
  if (!origin) return true;
  const normalized = origin.replace(/\/+$/, '');
  if (allowedOrigins.includes(normalized)) return true;
  try {
    const parsed = new URL(normalized);
    if (parsed.protocol === 'https:' && parsed.hostname.endsWith('.vercel.app')) {
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

async function startServer() {
  await initDatabase();
  await seedDatabase();

  const allowedOrigins = buildAllowedOrigins();
  const corsOptions: cors.CorsOptions = {
    origin: (origin, callback) => {
      if (isOriginAllowed(origin, allowedOrigins)) {
        callback(null, true);
      } else {
        callback(new Error(`Origin ${origin} not allowed by CORS`));
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  };

  const app = express();
  app.set('trust proxy', 1);
  app.use(cors(corsOptions));
  app.use(express.json({ limit: '2mb' }));

  const uploadsDir = path.resolve(process.cwd(), 'uploads');
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }

  // Path-confined upload serving
  app.get('/uploads/:filename', (req, res) => {
    const safeName = path.basename(req.params.filename);
    const resolved = path.resolve(uploadsDir, safeName);
    if (!resolved.startsWith(uploadsDir + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }
    res.sendFile(resolved);
  });

  app.use('/api', createApiRouter());

  // Error handler for multer, CORS & JSON parsing
  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    res.status(400).json({ error: err.message || 'Bad request.' });
  });

  const httpServer = http.createServer(app);
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: (origin, callback) => {
        if (isOriginAllowed(origin, allowedOrigins)) {
          callback(null, true);
        } else {
          callback(new Error('CORS origin not allowed'));
        }
      },
      credentials: true,
    },
  });

  io.use((socket, next) => {
    let token = typeof socket.handshake.auth?.token === 'string' ? socket.handshake.auth.token : '';
    if (!token && socket.handshake.headers.cookie) {
      const parts = socket.handshake.headers.cookie.split(';');
      for (const part of parts) {
        const [k, ...rest] = part.trim().split('=');
        if (k === SESSION_COOKIE_NAME) {
          token = decodeURIComponent(rest.join('='));
          break;
        }
      }
    }
    if (!token) {
      return next(new Error('Unauthorized'));
    }
    const payload = verifyToken(token);
    if (!payload) {
      return next(new Error('Invalid session'));
    }
    socket.data.userId = payload.sub;
    socket.data.role = payload.role;
    next();
  });

  io.on('connection', (socket) => {
    const userId = socket.data.userId as string;
    socket.join(`user:${userId}`);

    socket.on('order:join', async (orderId: string) => {
      try {
        if (typeof orderId !== 'string') return;
        const order = await db.get<{ customer_id: string; owner_id: string; driver_user_id: string | null }>(
          `
          SELECT o.customer_id, s.owner_id, d.user_id as driver_user_id
          FROM orders o
          JOIN shops s ON o.shop_id = s.id
          LEFT JOIN drivers d ON o.driver_id = d.id
          WHERE o.id = ?
        `,
          orderId
        );

        if (!order) return;
        if (order.customer_id === userId || order.owner_id === userId || order.driver_user_id === userId) {
          socket.join(`order:${orderId}`);
        }
      } catch {
        // Ignore socket room join errors
      }
    });
  });

  setSocketServer(io);

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const indexHtml = path.join(distDir, 'index.html');
    if (fs.existsSync(indexHtml)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(indexHtml);
      });
    } else {
      app.get('/', (_req, res) => {
        res.json({
          service: 'ZapLocal API',
          status: 'running',
          database: db.isPostgres ? 'supabase_postgres' : 'sqlite',
          health: '/api/health',
        });
      });
    }
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(
      `ZapLocal server running on http://0.0.0.0:${PORT} (DB: ${db.isPostgres ? 'Supabase PostgreSQL' : 'SQLite'})`
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start ZapLocal server:', err);
  process.exit(1);
});
