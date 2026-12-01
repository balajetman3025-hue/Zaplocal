import 'dotenv/config';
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

const PORT = 3000;

async function startServer() {
  initDatabase();
  seedDatabase();

  const app = express();
  app.set('trust proxy', 1);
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

  // Error handler for multer & JSON parsing
  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    res.status(400).json({ error: err.message || 'Bad request.' });
  });

  const httpServer = http.createServer(app);
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: true,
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

    socket.on('order:join', (orderId: string) => {
      if (typeof orderId !== 'string') return;
      const order = db
        .prepare(`
          SELECT o.customer_id, s.owner_id, d.user_id as driver_user_id
          FROM orders o
          JOIN shops s ON o.shop_id = s.id
          LEFT JOIN drivers d ON o.driver_id = d.id
          WHERE o.id = ?
        `)
        .get(orderId) as { customer_id: string; owner_id: string; driver_user_id: string | null } | undefined;

      if (!order) return;
      if (order.customer_id === userId || order.owner_id === userId || order.driver_user_id === userId) {
        socket.join(`order:${orderId}`);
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
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`ZapLocal server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start ZapLocal server:', err);
  process.exit(1);
});
