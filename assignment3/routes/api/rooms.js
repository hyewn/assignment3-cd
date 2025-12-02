const express = require('express');
const crypto = require('crypto');
const requireAuth = require('../../middlewares/auth');

const router = express.Router();
const rooms = new Map();

function createRoomId() {
  return crypto.randomBytes(16).toString('hex');
}

router.get('/', requireAuth, (req, res) => {
  const list = [];
  rooms.forEach((room, id) => {
    const count = room.participants || 0;
    list.push({
      id,
      title: room.title,
      count,
      canJoin: count < 3,
    });
  });
  res.json(list);
});

router.post('/', requireAuth, (req, res) => {
  const { title } = req.body || {};
  if (!title || !title.trim()) {
    return res.status(400).json({ message: 'title required' });
  }

  const id = createRoomId();
  rooms.set(id, {
    title: title.trim(),
    owner: req.user.username,
    participants: 0,
  });

  res.json({ id });
});

function setRoomCount(roomId, count) {
  const r = rooms.get(roomId);
  if (!r) return;

  if (count <= 0) {
    rooms.delete(roomId);
    return;
  }

  rooms.set(roomId, { ...r, participants: count });
}

module.exports = {
  router,
  rooms,
  setRoomCount,
};