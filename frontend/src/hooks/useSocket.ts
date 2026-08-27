import { useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';

const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:5000';

export const useSocket = (
  userId?: string,
  onAvailabilityUpdate?: (data: {
    facilityId: string;
    date: string;
    slotTime: string;
    status: 'AVAILABLE' | 'FULL' | 'JUST_BOOKED' | 'MAINTENANCE';
  }) => void,
  onNotificationReceived?: (notification: any) => void
) => {
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    // 1. Establish connection
    const socket = io(SOCKET_URL);
    socketRef.current = socket;

    socket.on('connect', () => {
      // console.log('Socket.io connected to server');
      if (userId) {
        socket.emit('register_user', userId);
      }
    });

    // 2. Setup listeners
    if (onAvailabilityUpdate) {
      socket.on('availability_update', onAvailabilityUpdate);
    }

    if (onNotificationReceived) {
      socket.on('notification', onNotificationReceived);
      // For demo, also listen for the global logging event
      socket.on('new_notification_logged', (data) => {
        if (userId && data.userId === userId) {
          onNotificationReceived(data);
        }
      });
    }

    // 3. Cleanup on unmount
    return () => {
      socket.off('availability_update');
      socket.off('notification');
      socket.off('new_notification_logged');
      socket.disconnect();
    };
  }, [userId, onAvailabilityUpdate, onNotificationReceived]);

  const emit = (event: string, data: any) => {
    socketRef.current?.emit(event, data);
  };

  return { socket: socketRef.current, emit };
};
