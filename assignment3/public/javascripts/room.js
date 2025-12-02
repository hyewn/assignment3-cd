import { ensureLogin } from './auth.js';

const ROOM_ID = window.ROOM_ID;
const peers = new Map();
const userNames = new Map();
let socket;
let localStream;
let me;

(async () => {
  me = await ensureLogin();
  if (!me) return;

  document.getElementById('who').textContent =
    `${me.username} (${me.realname})`;
  document.getElementById('room-id').textContent = ROOM_ID;

  await setupMedia();
  setupSocket();
  setupUI();
})();

async function setupMedia() {
  localStream = await navigator.mediaDevices.getUserMedia({
    video: true,
    audio: true,
  });
  addVideoStream('mine', localStream, `${me.username} (나)`);
}

function setupSocket() {
  socket = io();

  socket.on('connect', () => {
    socket.emit('join-room', {
      roomId: ROOM_ID,
      username: me.username,
    });
  });

  socket.on('room-full', () => {
    alert('이미 3명이 가득 찬 방입니다.');
    location.href = '/home';
  });

  socket.on('room-users', async ({ others }) => {
    for (const other of others) {
      userNames.set(other.socketId, other.username);
      await createPeerConnection(other.socketId, true);
    }
  });

  socket.on('user-joined', async ({ socketId, username }) => {
    userNames.set(socketId, username);
    await createPeerConnection(socketId, false);
  });

  socket.on('user-left', ({ socketId }) => {
    const pc = peers.get(socketId);
    if (pc) pc.close();
    peers.delete(socketId);
    userNames.delete(socketId);
    const box = document.getElementById('video-' + socketId);
    if (box) box.remove();
  });

  socket.on('signal', async ({ from, data }) => {
    let pc = peers.get(from);
    if (!pc) {
      pc = await createPeerConnection(from, false);
    }

    if (data.type === 'offer') {
      await pc.setRemoteDescription(new RTCSessionDescription(data));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      socket.emit('signal', { to: from, data: pc.localDescription });
    } else if (data.type === 'answer') {
      await pc.setRemoteDescription(new RTCSessionDescription(data));
    } else if (data.candidate) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(data.candidate));
      } catch (e) {
        console.error(e);
      }
    }
  });

  socket.on('chat', ({ username, message, time }) => {
    appendChat(username, message, time);
  });

  socket.on('error-msg', (msg) => {
    alert(msg);
    location.href = '/home';
  });
}

async function createPeerConnection(otherId, isOfferer) {
  if (peers.get(otherId)) return peers.get(otherId);

  const pc = new RTCPeerConnection({
    iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
  });

  localStream.getTracks().forEach((track) => {
    pc.addTrack(track, localStream);
  });

  pc.ontrack = (event) => {
    const [stream] = event.streams;
    const label = userNames.get(otherId) || otherId;
    addVideoStream(otherId, stream, label);
  };
  pc.onicecandidate = (event) => {
    if (event.candidate) {
      socket.emit('signal', {
        to: otherId,
        data: { candidate: event.candidate },
      });
    }
  };

  peers.set(otherId, pc);

  if (isOfferer) {
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    socket.emit('signal', { to: otherId, data: pc.localDescription });
  }

  return pc;
}

function addVideoStream(id, stream, label) {
  let box = document.getElementById('video-' + id);
  if (!box) {
    box = document.createElement('div');
    box.className = 'video-box';
    box.id = 'video-' + id;
    box.innerHTML = `
      <video autoplay playsinline></video>
      <div class="video-label">${label}</div>
    `;
    document.getElementById('videos').appendChild(box);
  } else {
    const div = box.querySelector('.video-label');
    if (div) div.textContent = label;
  }
  const video = box.querySelector('video');
  if (!video.srcObject) {
    video.srcObject = stream;
  }
}

function setupUI() {
  const btnLeave = document.getElementById('btn-leave');
  const btnCam = document.getElementById('btn-toggle-camera');
  const btnMic = document.getElementById('btn-toggle-mic');
  const chatInput = document.getElementById('chat-input');
  const btnChat = document.getElementById('btn-send-chat');

  btnLeave.addEventListener('click', () => {
    socket.emit('leave-room', { roomId: ROOM_ID });
    location.href = '/home';
  });

  btnCam.addEventListener('click', () => {
    const anyEnabled = localStream.getVideoTracks().some((t) => t.enabled);
    const nextEnabled = !anyEnabled;
    localStream.getVideoTracks().forEach((t) => {
      t.enabled = nextEnabled;
    });

    if (nextEnabled) {
      btnCam.classList.remove('off');
      btnCam.textContent = '카메라 끄기';
    } else {
      btnCam.classList.add('off');
      btnCam.textContent = '카메라 켜기';
    }
  });

  btnMic.addEventListener('click', () => {
    const anyEnabled = localStream.getAudioTracks().some((t) => t.enabled);
    const nextEnabled = !anyEnabled;
    localStream.getAudioTracks().forEach((t) => {
      t.enabled = nextEnabled;
    });

    if (nextEnabled) {
      btnMic.classList.remove('off');
      btnMic.textContent = '마이크 끄기';
    } else {
      btnMic.classList.add('off');
      btnMic.textContent = '마이크 켜기';
    }
  });

  btnChat.addEventListener('click', sendChat);
  chatInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') sendChat();
  });

  function sendChat() {
    const msg = chatInput.value.trim();
    if (!msg) return;
    socket.emit('chat', {
      roomId: ROOM_ID,
      username: me.username,
      message: msg,
    });
    chatInput.value = '';
  }
}

function appendChat(username, message, time) {
  const box = document.getElementById('chat-box');

  const item = document.createElement('div');
  item.className = 'chat-item';

  const header = document.createElement('div');
  header.className = 'chat-header';

  const nameSpan = document.createElement('span');
  nameSpan.className = 'chat-username';
  nameSpan.textContent = username;

  const timeSpan = document.createElement('span');
  timeSpan.className = 'chat-time';
  timeSpan.textContent = time;

  header.appendChild(nameSpan);
  header.appendChild(timeSpan);

  const body = document.createElement('div');
  body.className = 'chat-message';
  body.textContent = message;

  item.appendChild(header);
  item.appendChild(body);

  box.appendChild(item);
  box.scrollTop = box.scrollHeight;
}