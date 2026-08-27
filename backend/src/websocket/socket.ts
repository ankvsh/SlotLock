import { Server as SocketIOServer } from 'socket.io';
import { Server as HttpServer } from 'http';

let io: SocketIOServer | null = null;

// Map to track connected users and their sockets
const userSockets = new Map<string, string[]>(); // userId -> socketIds[]

export const initSocket = (server: HttpServer): SocketIOServer => {
  io = new SocketIOServer(server, {
    cors: {
      origin: '*', // Allow connections from Next.js dev server
      methods: ['GET', 'POST'],
    },
  });

  io.on('connection', (socket) => {
    // console.log(`Client connected: ${socket.id}`);

    // Allow a client to register their userId to receive direct notifications
    socket.on('register_user', (userId: string) => {
      // console.log(`User ${userId} registered with socket ${socket.id}`);
      if (!userSockets.has(userId)) {
        userSockets.set(userId, []);
      }
      userSockets.get(userId)?.push(socket.id);
    });

    socket.on('disconnect', () => {
      // Clean up disconnected sockets
      for (const [userId, sockets] of userSockets.entries()) {
        const filtered = sockets.filter((id) => id !== socket.id);
        if (filtered.length === 0) {
          userSockets.delete(userId);
        } else {
          userSockets.set(userId, filtered);
        }
      }
      // console.log(`Client disconnected: ${socket.id}`);
    });
  });

  return io;
};

/**
 * Broadcast an availability update for a facility slot to all clients
 */
export const emitAvailabilityUpdate = (
  facilityId: string,
  bookingDate: string,
  slotTime: string,
  status: 'AVAILABLE' | 'FULL' | 'JUST_BOOKED' | 'MAINTENANCE'
) => {
  if (!io) return;
  // Format the date to YYYY-MM-DD string to prevent timezone offsets in transmission
  const formattedDate = new Date(bookingDate).toISOString().split('T')[0];
  
  io.emit('availability_update', {
    facilityId,
    date: formattedDate,
    slotTime,
    status,
  });
};

/**
 * Send a notification directly to a registered user
 */
export const emitNotification = (userId: string, notification: any) => {
  if (!io) return;
  const sockets = userSockets.get(userId);
  if (sockets && sockets.length > 0) {
    sockets.forEach((socketId) => {
      io?.to(socketId).emit('notification', notification);
    });
  }
  // Also send to all admins if it's admin related, or emit globally for demo simplicity
  io.emit('new_notification_logged', { userId, ...notification });
};
