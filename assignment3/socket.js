const { Server } = require('socket.io');
const { rooms, setRoomCount } = require('./routes/api/rooms');

const usersInRoom = {};

function initSocket(server) {
  const io = new Server(server);

  io.on('connection', (socket) => {
    console.log('socket connected', socket.id);

    socket.on('join-room', ({ roomId, username }) => {
      const room = rooms.get(roomId);
      if (!room) {
        socket.emit('error-msg', '존재하지 않는 방입니다.');
        return;
      }

      const roomInfo = io.sockets.adapter.rooms.get(roomId);
      const currentCount = roomInfo ? roomInfo.size : 0;

      if (currentCount >= 3) {
        socket.emit('room-full');
        return;
      }

      socket.join(roomId);

      if (!usersInRoom[roomId]) usersInRoom[roomId] = {};
      usersInRoom[roomId][socket.id] = username;

      const newCount = currentCount + 1;
      setRoomCount(roomId, newCount);

      const others = [];
      for (const [id, name] of Object.entries(usersInRoom[roomId])) {
        if (id !== socket.id) {
          others.push({ socketId: id, username: name });
        }
      }
      socket.emit('room-users', { others });

      socket.to(roomId).emit('user-joined', {
        socketId: socket.id,
        username,
      });
    });

    socket.on('signal', ({ to, data }) => {
      io.to(to).emit('signal', { from: socket.id, data });
    });

    socket.on('chat', ({ roomId, username, message }) => {
      const time = new Date().toLocaleTimeString('ko-KR', {
        hour12: false,
        hour: '2-digit',
        minute: '2-digit',
      });
      io.to(roomId).emit('chat', { username, message, time });
    });

    socket.on('leave-room', ({ roomId }) => {
      socket.leave(roomId);

      if (usersInRoom[roomId]) {
        delete usersInRoom[roomId][socket.id];
        if (!Object.keys(usersInRoom[roomId]).length) {
          delete usersInRoom[roomId];
        }
      }

      const roomInfo = io.sockets.adapter.rooms.get(roomId);
      const size = roomInfo ? roomInfo.size : 0;

      setRoomCount(roomId, size);
      socket.to(roomId).emit('user-left', { socketId: socket.id });
    });

    socket.on('disconnecting', () => {
      for (const roomId of socket.rooms) {
        if (roomId === socket.id) continue;

        if (usersInRoom[roomId]) {
          delete usersInRoom[roomId][socket.id];
          if (!Object.keys(usersInRoom[roomId]).length) {
            delete usersInRoom[roomId];
          }
        }

        const roomInfo = io.sockets.adapter.rooms.get(roomId);
        const size = roomInfo ? roomInfo.size - 1 : 0;

        setRoomCount(roomId, size);
        socket.to(roomId).emit('user-left', { socketId: socket.id });
      }
    });
  });
}

module.exports = { initSocket };