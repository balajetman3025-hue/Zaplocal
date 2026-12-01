import crypto from 'crypto';
import type { Server as SocketIOServer } from 'socket.io';
import { db } from './db.ts';
import type { UserRole } from './types.ts';

let ioInstance: SocketIOServer | null = null;

export function setSocketServer(io: SocketIOServer): void {
  ioInstance = io;
}

export function getSocketServer(): SocketIOServer | null {
  return ioInstance;
}

export async function notifyUser(params: {
  userId: string;
  role: UserRole;
  title: string;
  message: string;
  type: string;
  relatedOrderId?: string;
}): Promise<void> {
  const id = `ntf_${crypto.randomUUID().slice(0, 12)}`;
  const now = new Date().toISOString();
  await db.run(
    `
    INSERT INTO notifications (id, user_id, role, title, message, type, related_order_id, is_read, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)
  `,
    id,
    params.userId,
    params.role,
    params.title,
    params.message,
    params.type,
    params.relatedOrderId || '',
    now
  );

  if (ioInstance) {
    ioInstance.to(`user:${params.userId}`).emit('notification:new', {
      id,
      user_id: params.userId,
      role: params.role,
      title: params.title,
      message: params.message,
      type: params.type,
      related_order_id: params.relatedOrderId || '',
      is_read: 0,
      created_at: now,
    });
  }
}

export function emitOrderUpdate(
  orderId: string,
  customerId: string,
  shopOwnerId: string,
  driverUserId?: string | null,
  payload?: Record<string, unknown>
): void {
  if (!ioInstance) return;
  const eventData = { orderId, ...payload };
  ioInstance.to(`user:${customerId}`).emit('order:updated', eventData);
  ioInstance.to(`user:${shopOwnerId}`).emit('order:updated', eventData);
  if (driverUserId) {
    ioInstance.to(`user:${driverUserId}`).emit('order:updated', eventData);
  }
  ioInstance.to(`order:${orderId}`).emit('order:updated', eventData);
}
