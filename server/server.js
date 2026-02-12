const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const { ExpressPeerServer } = require('peer');
const cors = require('cors');

const app = express();
const server = http.createServer(app);

// Socket.io setup
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

// PeerJS Server setup
const peerServer = ExpressPeerServer(server, {
  debug: true
});

app.use('/peerjs', peerServer);
app.use(cors());
app.use(express.json());

// Basic health check
app.get('/', (req, res) => {
  res.send('LanDiscord Server is running');
});

// Socket.io Logic
io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  socket.on('join-room', (userId, peerId) => {
    socket.join('main-room'); // Join a static room for now
    socket.to('main-room').emit('user-connected', { userId, peerId });

    socket.on('disconnect', () => {
      socket.to('main-room').emit('user-disconnected', peerId);
      console.log('User disconnected:', socket.id);
    });
  });

  socket.on('chat-message', (data) => {
    // Broadcast the message to all other connected clients
    io.to('main-room').emit('chat-message', data);
  });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
