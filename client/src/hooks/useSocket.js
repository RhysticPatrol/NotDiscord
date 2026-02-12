import { useEffect, useState, useRef } from 'react';
import io from 'socket.io-client';

const SERVER_URL = `http://${window.location.hostname}:5000`; // Auto-detect server IP

export const useSocket = () => {
  const [socket, setSocket] = useState(null);
  const [messages, setMessages] = useState([]);

  useEffect(() => {
    const newSocket = io(SERVER_URL);
    setSocket(newSocket);

    newSocket.on('chat-message', (message) => {
      setMessages((prev) => [...prev, message]);
    });

    return () => {
      newSocket.disconnect();
    };
  }, []);

  const sendMessage = (text, user) => {
    if (socket) {
        const messageData = {
            id: Date.now(),
            text,
            user,
            timestamp: new Date().toISOString()
        };
      socket.emit('chat-message', messageData);
      // Optimistically add message? No, wait for server broadcast to ensure order or just add it. 
      // Current server logic does io.emit which includes sender. So we don't need to add it manually here to avoid dupe.
    }
  };

  return { socket, messages, sendMessage };
};
