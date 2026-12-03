const { Server } = require('socket.io');
const { verifyToken } = require('../utils/token');

const initSocketServer = (httpServer) => {
  const io = new Server(httpServer, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST']
    }
  });

  // Socket authentication middleware (supports token in auth object or headers/query)
  io.use((socket, next) => {
    const token =
      socket.handshake.auth?.token ||
      socket.handshake.headers?.authorization?.replace('Bearer ', '') ||
      socket.handshake.query?.token;

    if (token) {
      try {
        const decoded = verifyToken(token);
        socket.user = decoded;
      } catch (err) {
        // Continue as guest or attach error if token was malformed
        socket.authError = 'Invalid token';
      }
    }
    next();
  });

  io.on('connection', (socket) => {
    console.log(`User connected: ${socket.id}`);

    // Room management
    socket.on('join_room', (room) => {
      const roomName = room || 'general';
      socket.join(roomName);
      console.log(`${socket.id} joined room ${roomName}`);
      socket.emit('room_joined', { room: roomName, message: `Joined room ${roomName}` });
    });

    socket.on('leave_room', (room) => {
      const roomName = room || 'general';
      socket.leave(roomName);
      console.log(`${socket.id} left room ${roomName}`);
      socket.emit('room_left', { room: roomName, message: `Left room ${roomName}` });
    });

    // Real-time message handling
    socket.on('send_message', (data) => {
      const room = data.room || 'general';
      const sender = data.sender || socket.user?.username || 'Anonymous';
      const message = data.message || '';
      const timestamp = new Date().toISOString();

      // Log matching Fig 3 format: [room] sender: message
      console.log(`[${room}] ${sender}: ${message}`);

      // Broadcast to all clients in the room including sender or via io.to
      io.to(room).emit('receive_message', {
        room,
        sender,
        message,
        timestamp
      });
    });

    socket.on('disconnect', () => {
      console.log(`User disconnected: ${socket.id}`);
    });
  });

  return io;
};

module.exports = { initSocketServer };
