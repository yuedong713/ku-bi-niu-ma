'use strict';

// Multiplayer server for 苦逼牛马.
// Run: npm install && npm start
// Default WebSocket endpoint: ws://<server-ip>:3000

const http = require('http');
const { WebSocketServer, WebSocket } = require('ws');
const { randomUUID } = require('crypto');

const PORT = Number(process.env.PORT || 3000);
const MAX_PLAYERS = 8;
const MAX_NAME = 12;
const MAX_CHAT = 240;
const rooms = new Map();

const server = http.createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: true, service: 'kubiniu-ma-multiplayer', rooms: rooms.size }));
    return;
  }
  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('苦逼牛马多人游戏服务器运行中。');
});

const wss = new WebSocketServer({ server, maxPayload: 16 * 1024 });

function send(ws, payload) {
  if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(payload));
}

function cleanText(value, max) {
  return String(value == null ? '' : value).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
}

function makeCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code;
  do {
    code = Array.from({ length: 5 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join('');
  } while (rooms.has(code));
  return code;
}

function getRoomFor(ws) {
  return ws.roomCode ? rooms.get(ws.roomCode) : null;
}

function roomSnapshot(room, viewerId) {
  return {
    code: room.code,
    day: room.day,
    status: room.status,
    players: room.players.map(player => ({
      id: player.id,
      name: player.name,
      avatarIndex: player.avatarIndex,
      ready: player.ready,
      dayReady: player.dayReady,
      money: player.money,
      achievement: player.achievement,
      score: player.money + player.achievement
    })),
    isHost: room.hostId === viewerId
  };
}

function broadcastRoom(room, type = 'roomUpdate') {
  for (const player of room.players) {
    send(player.ws, {
      type,
      playerId: player.id,
      room: roomSnapshot(room, player.id)
    });
  }
}

function stopCountdown(room) {
  if (room.countdownTimer) {
    clearInterval(room.countdownTimer);
    room.countdownTimer = null;
  }
}

function removePlayer(ws) {
  const room = getRoomFor(ws);
  if (!room) return;
  const removedId = ws.playerId;
  const index = room.players.findIndex(player => player.id === removedId);
  if (index >= 0) room.players.splice(index, 1);
  ws.roomCode = null;
  ws.playerId = null;

  if (room.players.length === 0) {
    stopCountdown(room);
    rooms.delete(room.code);
    return;
  }

  if (room.hostId === removedId && room.players.length) room.hostId = room.players[0].id;
  if (room.status === 'countdown') {
    stopCountdown(room);
    room.status = 'waiting';
    room.players.forEach(player => { player.ready = false; });
  }
  if (room.status === 'playing' && room.players.every(player => player.dayReady)) advanceOrFinish(room);
  else broadcastRoom(room);
}

function beginCountdown(room) {
  if (room.status !== 'waiting' || room.players.length < 1) return;
  if (!room.players.every(player => player.ready)) return;
  room.status = 'countdown';
  room.countdown = 10;
  stopCountdown(room);
  for (const player of room.players) send(player.ws, { type: 'countdown', seconds: room.countdown });
  room.countdownTimer = setInterval(() => {
    room.countdown -= 1;
    for (const player of room.players) send(player.ws, { type: 'countdown', seconds: Math.max(0, room.countdown) });
    if (room.countdown <= 0) {
      stopCountdown(room);
      room.status = 'playing';
      room.day = 1;
      room.players.forEach(player => { player.dayReady = false; });
      for (const player of room.players) {
        send(player.ws, { type: 'gameStart', playerId: player.id, room: roomSnapshot(room, player.id) });
      }
      broadcastRoom(room);
    }
  }, 1000);
}

function advanceOrFinish(room) {
  if (room.status !== 'playing' || !room.players.length) return;
  if (!room.players.every(player => player.dayReady)) return;
  if (room.day >= 30) {
    room.status = 'finished';
    const sorted = room.players
      .map(player => ({
        id: player.id,
        name: player.name,
        avatarIndex: player.avatarIndex,
        money: player.money,
        achievement: player.achievement,
        score: player.money + player.achievement
      }))
      .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, 'zh-CN'));
    const ranking = sorted.map((player, index) => ({
      ...player,
      rank: index + 1,
      title: index === 0 ? '优质牛马' : (index === sorted.length - 1 && sorted.length > 1 ? '整顿职场之人' : '职场幸存者')
    }));
    for (const player of room.players) send(player.ws, { type: 'gameFinished', ranking, room: roomSnapshot(room, player.id) });
    return;
  }
  room.day += 1;
  room.players.forEach(player => { player.dayReady = false; });
  for (const player of room.players) {
    send(player.ws, { type: 'dayChanged', day: room.day, playerId: player.id, room: roomSnapshot(room, player.id) });
  }
  broadcastRoom(room);
}

wss.on('connection', ws => {
  ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });
  ws.roomCode = null;
  ws.playerId = null;

  ws.on('message', raw => {
    let message;
    try { message = JSON.parse(raw.toString()); }
    catch (_) { send(ws, { type: 'error', message: '消息格式无效。' }); return; }

    if (message.type === 'createRoom') {
      if (ws.roomCode) removePlayer(ws);
      const code = makeCode();
      const playerData = message.player || {};
      const player = {
        id: randomUUID(), ws,
        name: cleanText(playerData.name, MAX_NAME) || '牛马员工',
        avatarIndex: Math.max(0, Math.min(9, Number(playerData.avatarIndex) || 0)),
        ready: false, dayReady: false, money: 0, achievement: 0
      };
      const room = { code, hostId: player.id, players: [player], day: 1, status: 'waiting', countdown: 10, countdownTimer: null };
      rooms.set(code, room);
      ws.roomCode = code;
      ws.playerId = player.id;
      send(ws, { type: 'roomCreated', playerId: player.id, room: roomSnapshot(room, player.id) });
      return;
    }

    if (message.type === 'joinRoom') {
      const code = cleanText(message.roomCode, 6).toUpperCase();
      const room = rooms.get(code);
      if (!room) { send(ws, { type: 'error', message: '没有找到这个房间，请检查房间号。' }); return; }
      if (room.status !== 'waiting') { send(ws, { type: 'error', message: '房间已经开始游戏，暂时不能加入。' }); return; }
      if (room.players.length >= MAX_PLAYERS) { send(ws, { type: 'error', message: '房间已满，最多支持 8 人。' }); return; }
      if (ws.roomCode) removePlayer(ws);
      const playerData = message.player || {};
      const player = {
        id: randomUUID(), ws,
        name: cleanText(playerData.name, MAX_NAME) || '牛马员工',
        avatarIndex: Math.max(0, Math.min(9, Number(playerData.avatarIndex) || 0)),
        ready: false, dayReady: false, money: 0, achievement: 0
      };
      room.players.push(player);
      ws.roomCode = room.code;
      ws.playerId = player.id;
      send(ws, { type: 'roomJoined', playerId: player.id, room: roomSnapshot(room, player.id) });
      broadcastRoom(room);
      return;
    }

    const room = getRoomFor(ws);
    if (!room) { send(ws, { type: 'error', message: '请先创建或加入一个房间。' }); return; }
    const player = room.players.find(item => item.id === ws.playerId);
    if (!player) { send(ws, { type: 'error', message: '玩家信息已失效，请重新加入房间。' }); return; }

    if (message.type === 'ready') {
      if (room.status !== 'waiting') { send(ws, { type: 'error', message: '房间已经开始准备倒计时。' }); return; }
      player.ready = true;
      broadcastRoom(room);
      beginCountdown(room);
      return;
    }

    if (message.type === 'stats') {
      player.money = Number.isFinite(Number(message.money)) ? Math.round(Number(message.money)) : player.money;
      player.achievement = Number.isFinite(Number(message.achievement)) ? Math.max(0, Math.round(Number(message.achievement))) : player.achievement;
      broadcastRoom(room);
      return;
    }

    if (message.type === 'chat') {
      const text = cleanText(message.text, MAX_CHAT);
      if (!text) return;
      const packet = { type: 'chatMessage', playerId: player.id, name: player.name, text, sentAt: Date.now() };
      for (const member of room.players) send(member.ws, packet);
      return;
    }

    if (message.type === 'nextDay') {
      if (room.status !== 'playing') { send(ws, { type: 'error', message: '当前不是进行中的游戏。' }); return; }
      player.dayReady = true;
      const readyCount = room.players.filter(item => item.dayReady).length;
      for (const member of room.players) send(member.ws, { type: 'dayWaiting', readyCount, total: room.players.length });
      advanceOrFinish(room);
      return;
    }

    if (message.type === 'leaveRoom') {
      removePlayer(ws);
      send(ws, { type: 'leftRoom' });
      return;
    }

    send(ws, { type: 'error', message: '不支持的操作。' });
  });

  ws.on('close', () => removePlayer(ws));
  ws.on('error', () => removePlayer(ws));
});

// Keep public cloud WebSocket connections alive through reverse proxies.
const heartbeat = setInterval(() => {
  for (const ws of wss.clients) {
    if (ws.isAlive === false) { ws.terminate(); continue; }
    ws.isAlive = false;
    if (ws.readyState === WebSocket.OPEN) ws.ping();
  }
}, 25000);

wss.on('close', () => clearInterval(heartbeat));

server.listen(PORT, '0.0.0.0', () => {
  console.log(`苦逼牛马多人服务器已启动：ws://0.0.0.0:${PORT}`);
  console.log(`健康检查地址：http://127.0.0.1:${PORT}/health`);
});
