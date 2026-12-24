import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from '../hooks/useAuth.js';
import { useToast } from '../hooks/useToast.js';
import { SocketContext } from './socketContext.js';

export function SocketProvider({ children }) {
  const { token, user } = useAuth();
  const { showToast } = useToast();
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!token || !user || !import.meta.env.VITE_SOCKET_URL) {
      setSocket(null);
      setConnected(false);
      return undefined;
    }

    const connection = io(import.meta.env.VITE_SOCKET_URL, {
      auth: { token },
    });
    setSocket(connection);
    connection.on('connect', () => setConnected(true));
    connection.on('disconnect', () => setConnected(false));
    connection.on('notification', (notification) => {
      showToast(notification?.message || 'You have a new notification', 'info');
    });
    const disconnectOnLogout = () => connection.disconnect();
    window.addEventListener('auth:logout', disconnectOnLogout);

    return () => {
      window.removeEventListener('auth:logout', disconnectOnLogout);
      connection.disconnect();
      setSocket(null);
      setConnected(false);
    };
  }, [token, user, showToast]);

  return (
    <SocketContext.Provider value={{ socket, connected }}>
      {children}
    </SocketContext.Provider>
  );
}
