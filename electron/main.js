const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const sqlite3 = require('sqlite3').verbose();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const ioClient = require('socket.io-client');

const PORT = 5000;

// SQLite setup
const dbPath = path.join(app.getPath('userData'), 'lanmessenger.db');
const db = new sqlite3.Database(dbPath);

db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS peers (
    ip TEXT PRIMARY KEY,
    nickname TEXT
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sender_ip TEXT,
    chat TEXT DEFAULT 'general',
    content TEXT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);
  // Try to add chat column for existing DBs (will ignore if exists)
  db.run(`ALTER TABLE messages ADD COLUMN chat TEXT DEFAULT 'general'`, (err) => {});
});

// Express & Socket.io Server Setup (Local Node)
const expressApp = express();
expressApp.use('/files', express.static(path.join(app.getPath('userData'), 'files')));
const server = http.createServer(expressApp);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// Keep track of active outbound connections to other peers
const activeConnections = {}; // ip -> socket object

io.on('connection', (socket) => {
  const clientIpRaw = socket.handshake.address;
  const clientIp = clientIpRaw.includes('::ffff:') ? clientIpRaw.split('::ffff:')[1] : clientIpRaw;
  console.log('Incoming connection from:', clientIp);

  socket.on('chat_message', (msg) => {
    let finalContent = msg.content || '';
    const chat = msg.chat || 'general';

    if (msg.files && msg.files.length > 0) {
      const filesDir = path.join(app.getPath('userData'), 'files');
      if (!fs.existsSync(filesDir)) fs.mkdirSync(filesDir, { recursive: true });
      
      for (const f of msg.files) {
        const safeName = Date.now() + '_' + f.name.replace(/[^a-zA-Z0-9.\-_]/g, '');
        const filePath = path.join(filesDir, safeName);
        fs.writeFileSync(filePath, f.buffer);
        
        const url = `http://localhost:${PORT}/files/${safeName}`;
        if (f.type && f.type.startsWith('image/')) {
          finalContent += `\n\n![${f.name}](${url})`;
        } else {
          finalContent += `\n\n[📁 ${f.name}](${url})`;
        }
      }
    }

    // Save to DB and notify frontend
    db.run(`INSERT INTO messages (sender_ip, chat, content) VALUES (?, ?, ?)`, [clientIp, chat, finalContent], function(err) {
      if (!err) {
        if (mainWindow) {
          mainWindow.webContents.send('new_message', {
            id: this.lastID,
            sender_ip: clientIp,
            chat: chat,
            content: finalContent,
            timestamp: new Date().toISOString()
          });
        }
      }
    });
  });

  socket.on('disconnect', () => {
    console.log('Client disconnected:', clientIp);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`LAN Messenger server listening on port ${PORT}`);
});

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  // Check if we are running in dev mode
  if (process.env.NODE_ENV === 'development' || !app.isPackaged) {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', function () {
  if (process.platform !== 'darwin') app.quit();
});

// --- IPC Handlers for Frontend ---

// Get peers
ipcMain.handle('get_peers', () => {
  return new Promise((resolve, reject) => {
    db.all(`SELECT * FROM peers`, [], (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
});

// Add/Update peer
ipcMain.handle('save_peer', (event, { ip, nickname }) => {
  return new Promise((resolve, reject) => {
    db.run(`INSERT INTO peers (ip, nickname) VALUES (?, ?) ON CONFLICT(ip) DO UPDATE SET nickname=excluded.nickname`, [ip, nickname], function(err) {
      if (err) reject(err);
      else resolve({ success: true });
    });
  });
});

// Get messages
ipcMain.handle('get_messages', () => {
  return new Promise((resolve, reject) => {
    db.all(`SELECT * FROM messages ORDER BY timestamp ASC`, [], (err, rows) => {      
      if (err) reject(err);
      else resolve(rows);
    });
  });
});

// Clear messages
ipcMain.handle('clear_messages', () => {
  return new Promise((resolve, reject) => {
    db.run(`DELETE FROM messages`, function(err) {
      if (err) reject(err);
      else resolve({ success: true });
    });
  });
});

// Send message
ipcMain.handle('send_message', (event, data) => {
  return new Promise((resolve, reject) => {
    const me = 'localhost';
    const chat = data.chat || 'general';
    let finalContent = data.content || '';
    
    // Process files
    const outgoingFiles = [];
    if (data.files && data.files.length > 0) {
      const filesDir = path.join(app.getPath('userData'), 'files');
      if (!fs.existsSync(filesDir)) fs.mkdirSync(filesDir, { recursive: true });

      for (const f of data.files) {
        try {
          const buffer = fs.readFileSync(f.path);
          outgoingFiles.push({ name: f.name, type: f.type, buffer: buffer });
          
          // Also save a copy for myself to display
          const safeName = Date.now() + '_' + f.name.replace(/[^a-zA-Z0-9.\-_]/g, '');
          const localPath = path.join(filesDir, safeName);
          fs.writeFileSync(localPath, buffer);
          
          const url = `http://localhost:${PORT}/files/${safeName}`;
          if (f.type && f.type.startsWith('image/')) {
            finalContent += `\n\n![${f.name}](${url})`;
          } else {
            finalContent += `\n\n[📁 ${f.name}](${url})`;
          }
        } catch (err) {
          console.error("Failed to read file", f.path, err);
        }
      }
    }

    db.run(`INSERT INTO messages (sender_ip, chat, content) VALUES (?, ?, ?)`, [me, chat, finalContent], function(err) {
      if (err) return reject(err);
      const msgObj = {
        id: this.lastID,
        sender_ip: me,
        chat: chat,
        content: finalContent,
        timestamp: new Date().toISOString()
      };
      
      const payload = { content: data.content, files: outgoingFiles, chat: chat };

      // 2. Send to peers
      if (chat === 'general') {
        db.all(`SELECT ip FROM peers`, [], (err, peers) => {
          if (!err && peers) {
            peers.forEach(peer => {
              const ip = peer.ip;
              if (!activeConnections[ip]) {
                activeConnections[ip] = ioClient(`http://${ip}:${PORT}`);
              }
              activeConnections[ip].emit('chat_message', payload);
            });
          }
        });
      } else {
        // Send directly to the peer
        if (!activeConnections[chat]) {
          activeConnections[chat] = ioClient(`http://${chat}:${PORT}`);
        }
        activeConnections[chat].emit('chat_message', payload);
      }

      resolve(msgObj);
    });
  });
});
