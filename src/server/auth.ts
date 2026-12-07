import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import type { NextFunction, Request, Response } from 'express';
import { db } from './db.ts';
import type { AuthUser, JwtPayload, UserRole } from './types.ts';

const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
const JWT_ISSUER = 'zaplocal-api';
const JWT_AUDIENCE = 'zaplocal-client';
export const SESSION_COOKIE_NAME = 'zaplocal_session';

export interface AuthedRequest extends Request {
  user?: AuthUser;
  tokenPayload?: JwtPayload;
}

export function signToken(user: AuthUser): string {
  const payload: JwtPayload = {
    sub: user.id,
    role: user.role,
    email: user.email,
    jti: crypto.randomUUID(),
  };
  return jwt.sign(payload, JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: '7d',
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
  });
}

export function verifyToken(token: string): JwtPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET, {
      algorithms: ['HS256'],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    }) as JwtPayload;
  } catch {
    return null;
  }
}

export async function isTokenRevoked(jti?: string): Promise<boolean> {
  if (!jti) return false;
  const row = await db.get<{ jti: string }>('SELECT jti FROM revoked_tokens WHERE jti = ?', jti);
  return Boolean(row);
}

export async function revokeToken(token: string | null): Promise<void> {
  if (!token) return;
  const decoded = verifyToken(token);
  if (!decoded?.jti) return;
  const expiresAt = decoded.exp ? decoded.exp * 1000 : Date.now() + 7 * 24 * 60 * 60 * 1000;
  try {
    await db.run(
      'INSERT INTO revoked_tokens (jti, expires_at) VALUES (?, ?) ON CONFLICT (jti) DO NOTHING',
      decoded.jti,
      expiresAt
    );
    await db.run('DELETE FROM revoked_tokens WHERE expires_at < ?', Date.now());
  } catch {
    // Ignore cleanup errors
  }
}

export function extractCookieToken(req: Request): string | null {
  const raw = req.headers.cookie;
  if (!raw) return null;
  const parts = raw.split(';');
  for (const part of parts) {
    const [k, ...rest] = part.trim().split('=');
    if (k === SESSION_COOKIE_NAME) {
      return decodeURIComponent(rest.join('='));
    }
  }
  return null;
}

export function extractBearerOrCookieToken(req: Request): { token: string | null; usedCookie: boolean } {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return { token: authHeader.slice(7).trim(), usedCookie: false };
  }
  const cookieToken = extractCookieToken(req);
  return { token: cookieToken, usedCookie: Boolean(cookieToken) };
}

export function setSessionCookie(res: Response, token: string): void {
  const isProd = process.env.NODE_ENV === 'production';
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: isProd || true,
    sameSite: 'none',
    partitioned: true,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    partitioned: true,
    path: '/',
  });
}

export async function authenticate(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const { token, usedCookie } = extractBearerOrCookieToken(req);

    if (!token) {
      res.status(401).json({ error: 'Authentication required. Please sign in.' });
      return;
    }

    // CSRF defense for cookie-authenticated state-changing requests
    if (usedCookie && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
      const xRequestedWith = req.headers['x-requested-with'];
      const origin = req.headers.origin;
      const host = (req.headers['x-forwarded-host'] as string) || req.headers.host || '';
      let originMatchesHost = false;
      if (origin && host) {
        try {
          originMatchesHost = new URL(origin).host === host;
        } catch {
          originMatchesHost = false;
        }
      }
      if (xRequestedWith !== 'ZapLocal' && !originMatchesHost) {
        res.status(403).json({ error: 'Forbidden: Invalid request origin.' });
        return;
      }
    }

    const decoded = verifyToken(token);
    if (!decoded || (await isTokenRevoked(decoded.jti))) {
      res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
      return;
    }

    const user = await db.get<AuthUser>(
      'SELECT id, name, email, phone, role, avatar_url, created_at FROM users WHERE id = ?',
      decoded.sub
    );

    if (!user) {
      res.status(401).json({ error: 'Account no longer exists.' });
      return;
    }

    req.user = user;
    req.tokenPayload = decoded;
    next();
  } catch (err) {
    next(err);
  }
}

export async function optionalAuthenticate(req: AuthedRequest, _res: Response, next: NextFunction): Promise<void> {
  try {
    const { token } = extractBearerOrCookieToken(req);
    if (token) {
      const decoded = verifyToken(token);
      if (decoded && !(await isTokenRevoked(decoded.jti))) {
        const user = await db.get<AuthUser>(
          'SELECT id, name, email, phone, role, avatar_url, created_at FROM users WHERE id = ?',
          decoded.sub
        );
        if (user) {
          req.user = user;
          req.tokenPayload = decoded;
        }
      }
    }
    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(...roles: UserRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: `Access restricted to ${roles.join(' or ')} accounts.` });
      return;
    }
    next();
  };
}
