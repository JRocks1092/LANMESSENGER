# LAN Messenger — Developer Documentation

> Comprehensive technical documentation for the LAN Messenger desktop application.

---

## Table of Contents

- [1. Overview](#1-overview)
- [2. System Architecture](#2-system-architecture)
- [3. Backend — Electron Main Process](#3-backend--electron-main-process)
  - [3.1 Database Schema](#31-database-schema)
  - [3.2 Socket.io Server](#32-socketio-server)
  - [3.3 Express Static File Server](#33-express-static-file-server)
  - [3.4 IPC Handlers](#34-ipc-handlers)
- [4. Frontend — React Renderer](#4-frontend--react-renderer)
  - [4.1 Component Tree](#41-component-tree)
  - [4.2 Component Reference](#42-component-reference)
  - [4.3 Preload Bridge API](#43-preload-bridge-api)
- [5. Networking & Communication](#5-networking--communication)
  - [5.1 Message Flow](#51-message-flow)
  - [5.2 File Transfer Flow](#52-file-transfer-flow)
  - [5.3 Peer Discovery](#53-peer-discovery)
- [6. Styling & Design System](#6-styling--design-system)
- [7. Build & Deployment](#7-build--deployment)
- [8. Troubleshooting](#8-troubleshooting)

---

## 1. Overview

LAN Messenger is a cross-platform desktop application that enables real-time communication between developers on a local area network (LAN). It is designed as a self-contained, serverless messaging tool — each instance acts as both a server and a client.

**Key Design Decisions:**

- **No central server** — Every node is equal. Each Electron instance runs its own Socket.io server and connects outbound to known peers.
- **Local persistence** — SQLite stores peers and messages locally per machine. There is no shared state.
- **Developer-first** — First-class support for Markdown, code syntax highlighting, and file sharing.
- **Security by isolation** — Electron's context isolation and a strict preload bridge prevent the renderer from accessing Node.js APIs directly.

---

## 2. System Architecture

```
┌───────────────────────────────────────────────────────────────┐
│                        Electron App                           │
│                                                               │
│   Renderer Process (React)          Main Process (Node.js)    │
│  ┌─────────────────────┐          ┌─────────────────────────┐ │
│  │                     │          │                         │ │
│  │  App.jsx            │◄──IPC──►│  main.js                │ │
│  │  ├── Sidebar.jsx    │          │  ├── SQLite Database    │ │
│  │  ├── Chat.jsx       │          │  ├── Socket.io Server   │ │
│  │  └── RightPane.jsx  │          │  ├── Socket.io Clients  │ │
│  │                     │          │  └── Express File Server│ │
│  └─────────────────────┘          └─────────────────────────┘ │
│           ▲                                  ▲                │
│           │ preload.js (contextBridge)        │                │
│           ▼                                  ▼                │
│  window.api = {                    Listens on 0.0.0.0:5000   │
│    getPeers, savePeer,             Connects to peer:5000      │
│    getMessages, sendMessage,                                  │
│    clearMessages, onNewMessage                                │
│  }                                                            │
└───────────────────────────────────────────────────────────────┘
```

**Process Model:**

| Process | Role | Technologies |
|---|---|---|
| **Main Process** | Backend: database, networking, file system | Node.js, SQLite, Socket.io, Express |
| **Renderer Process** | Frontend: UI rendering and user interaction | React 18, Vite 5, CSS |
| **Preload Script** | Secure bridge between Main and Renderer | Electron contextBridge |

---

## 3. Backend — Electron Main Process

**File:** `electron/main.js`

The main process is the backbone of the application. It handles:

1. Window creation and lifecycle
2. SQLite database management
3. Socket.io server (incoming connections from peers)
4. Socket.io client connections (outbound to peers)
5. Express static file server (for shared files)
6. IPC handlers (communication with the renderer)

---

### 3.1 Database Schema

The SQLite database is stored at `<Electron userData>/lanmessenger.db`.

#### Table: `peers`

| Column | Type | Constraints | Description |
|---|---|---|---|
| `ip` | TEXT | PRIMARY KEY | The peer's IP address |
| `nickname` | TEXT | — | User-assigned display name |

#### Table: `messages`

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | INTEGER | PRIMARY KEY AUTOINCREMENT | Unique message ID |
| `sender_ip` | TEXT | — | IP of the message sender (`localhost` for self) |
| `chat` | TEXT | DEFAULT `'general'` | Channel identifier: `'general'` or a peer IP |
| `content` | TEXT | — | Message body (supports Markdown) |
| `timestamp` | DATETIME | DEFAULT `CURRENT_TIMESTAMP` | When the message was created |

**Migration Note:** The `chat` column was added via `ALTER TABLE` with a fallback — existing databases without this column will have it added silently.

---

### 3.2 Socket.io Server

The Socket.io server listens on `0.0.0.0:5000` with CORS enabled for all origins.

#### Event: `connection`

Triggered when a peer connects. The peer's IP is extracted from `socket.handshake.address`, with IPv6-mapped IPv4 addresses normalized.

#### Event: `chat_message`

**Payload:**
```json
{
  "content": "string — message text (Markdown)",
  "chat": "string — 'general' or peer IP",
  "files": [
    {
      "name": "filename.ext",
      "type": "MIME type string",
      "buffer": "<binary Buffer>"
    }
  ]
}
```

**Processing:**
1. If files are present, each is saved to `<userData>/files/` with a timestamped safe filename.
2. Image files are appended to the message as Markdown image syntax: `![name](url)`.
3. Non-image files are appended as Markdown links: `[📁 name](url)`.
4. The final message is inserted into the `messages` table.
5. The renderer is notified via `mainWindow.webContents.send('new_message', msgObj)`.

---

### 3.3 Express Static File Server

A minimal Express server serves shared files:

```
GET http://localhost:5000/files/<filename>
```

Files are stored in the `<userData>/files/` directory. This allows peers to download shared files via HTTP.

---

### 3.4 IPC Handlers

All IPC communication uses Electron's `ipcMain.handle` / `ipcRenderer.invoke` pattern (async, promise-based).

| Channel | Direction | Parameters | Returns | Description |
|---|---|---|---|---|
| `get_peers` | Renderer → Main | — | `Peer[]` | Fetch all saved peers |
| `save_peer` | Renderer → Main | `{ ip, nickname }` | `{ success: true }` | Add or update a peer (upsert) |
| `get_messages` | Renderer → Main | — | `Message[]` | Fetch all messages, ordered by timestamp ASC |
| `send_message` | Renderer → Main | `{ content, files, chat }` | `Message` | Send a message to peer(s) |
| `clear_messages` | Renderer → Main | — | `{ success: true }` | Delete all messages from the database |
| `new_message` | Main → Renderer | `Message` | — | Push notification for incoming messages |

#### `send_message` — Detailed Flow

1. **File processing:** Each file in `data.files` is read from disk (`fs.readFileSync(f.path)`), saved locally, and Markdown links are appended to the content.
2. **Database insert:** The message (with processed content) is saved to the local SQLite database.
3. **Peer dispatch:**
   - If `chat === 'general'`: The message is emitted to **all** known peers.
   - If `chat === <peerIP>`: The message is emitted only to that specific peer.
4. **Connection management:** Outbound Socket.io client connections are lazily created and cached in `activeConnections[ip]`.

---

## 4. Frontend — React Renderer

### 4.1 Component Tree

```
main.jsx
└── <App>
    ├── <Sidebar>          — Peer list, channel selection, add-peer form
    ├── <Chat>             — Message display, Markdown rendering, input
    │   └── <CodeBlock>    — Syntax-highlighted code with copy button
    └── <RightPane>        — File drag-and-drop attachment panel
```

---

### 4.2 Component Reference

#### `App.jsx` — Root Component

**State:**

| State Variable | Type | Description |
|---|---|---|
| `peers` | `Peer[]` | List of known peers from the database |
| `messages` | `Message[]` | All messages loaded from the database |
| `pendingFiles` | `FileRef[]` | Files queued for attachment (not yet sent) |
| `activeChat` | `string` | Current channel: `'general'` or a peer's IP |

**Lifecycle:**
- On mount, fetches peers and messages via `window.api`.
- Registers a listener for `new_message` events from the main process.

**Handlers:**

| Handler | Purpose |
|---|---|
| `handleAddPeer(ip, nickname)` | Saves peer and refreshes the peer list |
| `handleSendMessage(content)` | Sends message with pending files, then clears the file queue |
| `handleClearMessages()` | Clears all messages from the database and UI |

---

#### `Sidebar.jsx` — Navigation & Peer Management

**Props:**

| Prop | Type | Description |
|---|---|---|
| `peers` | `Peer[]` | List of peers to display |
| `onAddPeer` | `(ip, nickname) => void` | Callback to add a new peer |
| `activeChat` | `string` | Currently selected channel |
| `setActiveChat` | `(chat) => void` | Callback to switch channels |

**Features:**
- Displays a "General Chat" channel (broadcasts to all peers).
- Lists individual peers as direct-message channels.
- Includes an "Add Peer" form with IP and nickname fields.
- Active channel is highlighted with the accent color.

---

#### `Chat.jsx` — Message Display & Input

**Props:**

| Prop | Type | Description |
|---|---|---|
| `peers` | `Peer[]` | Used to resolve sender IPs to nicknames |
| `messages` | `Message[]` | Full message list (filtered internally by `activeChat`) |
| `onSendMessage` | `(content) => void` | Callback to send a message |
| `activeChat` | `string` | Current channel for filtering |
| `onClearMessages` | `() => void` | Callback to clear chat history |

**Features:**
- Filters messages by the active channel.
- Renders messages with full **Markdown** support (via `react-markdown` + `remark-gfm`).
- **Code blocks** get syntax highlighting (Prism, VS Code Dark+ theme) and a copy-to-clipboard button.
- **Code Mode** toggle wraps input in triple backticks automatically.
- Auto-scrolls to the latest message.
- `Enter` sends, `Shift+Enter` adds a new line.

**Internal Component: `CodeBlock`**
- Detects fenced code blocks with language tags.
- Renders them via `react-syntax-highlighter` (Prism).
- Provides a copy button with visual feedback (Copy → Check icon).

---

#### `RightPane.jsx` — File Attachments

**Props:**

| Prop | Type | Description |
|---|---|---|
| `pendingFiles` | `FileRef[]` | Queued files awaiting send |
| `setPendingFiles` | `(setter) => void` | State setter for the file queue |

**Features:**
- **Drag-and-drop zone** for file attachment.
- Displays queued files with icon, name, and size.
- Distinguishes between image and non-image files (different icons).
- Remove button (`X`) to dequeue individual files.
- Only accepts files with a `path` property (Electron environment).

---

### 4.3 Preload Bridge API

**File:** `electron/preload.js`

The preload script exposes a secure `window.api` object to the renderer via `contextBridge.exposeInMainWorld`.

```javascript
window.api = {
  getPeers()                  // → Promise<Peer[]>
  savePeer({ ip, nickname })  // → Promise<{ success: boolean }>
  getMessages()               // → Promise<Message[]>
  sendMessage({ content, files, chat })  // → Promise<Message>
  clearMessages()             // → Promise<{ success: boolean }>
  onNewMessage(callback)      // Registers a listener for incoming messages
}
```

**Security:** `nodeIntegration` is disabled and `contextIsolation` is enabled, ensuring the renderer cannot access Node.js APIs directly.

---

## 5. Networking & Communication

### 5.1 Message Flow

#### Sending a Message (General Channel)

```
User types message
       │
       ▼
Renderer calls window.api.sendMessage({ content, chat: 'general' })
       │
       ▼
Main Process (IPC Handler)
  ├── Processes files (if any)
  ├── Saves to local SQLite
  ├── For each peer in DB:
  │     ├── Get/create Socket.io client connection to peer:5000
  │     └── Emit 'chat_message' event
  └── Returns message object to renderer
       │
       ▼
Renderer updates UI with sent message
```

#### Receiving a Message

```
Peer emits 'chat_message' to our Socket.io server (port 5000)
       │
       ▼
Main Process (Socket.io Server)
  ├── Processes files (saves to disk)
  ├── Saves to local SQLite
  └── Sends 'new_message' via IPC to renderer
       │
       ▼
Renderer appends message to state → UI updates
```

---

### 5.2 File Transfer Flow

```
Sender                                    Receiver
──────                                    ────────
1. User drops file onto RightPane
2. File metadata queued in state
3. User clicks Send
4. Main process reads file from disk
5. File buffer sent via Socket.io  ──────►  6. Socket.io server receives buffer
                                            7. File saved to <userData>/files/
                                            8. Express serves file at /files/<name>
                                            9. Markdown link added to message
                                           10. Message saved + pushed to UI
```

**File naming:** Files are saved with the pattern `<timestamp>_<sanitized-name>` to avoid collisions and path traversal.

---

### 5.3 Peer Discovery

Peer discovery is **manual** in the current implementation:

1. User enters the peer's IP address and nickname.
2. The peer is saved to the local SQLite database.
3. When sending a general message, the app iterates all stored peers and connects to each via Socket.io.

**Connection Management:**
- Outbound connections are **lazily created** on first message send.
- Connections are **cached** in the `activeConnections` map keyed by IP.
- There is no heartbeat or automatic reconnection logic in the current implementation.

---

## 6. Styling & Design System

**File:** `src/index.css`

The UI follows a **Discord-like dark theme** using CSS custom properties.

### CSS Variables (Design Tokens)

| Variable | Value | Usage |
|---|---|---|
| `--bg-primary` | `#313338` | Main background (chat area) |
| `--bg-secondary` | `#2b2d31` | Sidebar and right pane |
| `--bg-tertiary` | `#1e1f22` | Input backgrounds, code headers |
| `--bg-accent` | `#5865F2` | Buttons, active states (Discord Blurple) |
| `--bg-accent-hover` | `#4752C4` | Button hover state |
| `--text-normal` | `#dbdee1` | Default text color |
| `--text-muted` | `#949ba4` | Secondary/hint text |
| `--text-header` | `#f2f3f5` | Headers and sender names |
| `--border-color` | `#1e1f22` | Dividers and borders |

### Typography

- **Font Family:** Inter (Google Fonts), weights 300–700
- **Code Font:** Consolas, Monaco, monospace

### Layout

The app uses a **three-panel layout** via CSS Flexbox:

```
┌──────────┬─────────────────────────┬──────────┐
│ Sidebar  │       Chat Area         │  Right   │
│ (240px)  │       (flex: 1)         │  Pane    │
│          │                         │  (300px) │
└──────────┴─────────────────────────┴──────────┘
```

---

## 7. Build & Deployment

### Development

```bash
npm run electron:dev
```

This uses `concurrently` to:
1. Start the Vite dev server on `http://localhost:5173`
2. Wait for the server to be ready (`wait-on`)
3. Launch Electron, which loads the Vite URL

### Production Build

```bash
npm run electron:build
```

This:
1. Runs `vite build` to produce optimized static files in `dist/`
2. Runs `electron-builder` to package the app

### Build Targets

| Platform | Formats | Output Directory |
|---|---|---|
| **Windows** | NSIS installer, Portable `.exe` | `output/` |
| **Linux** | RPM, AppImage | `output/` |

### Electron Builder Configuration

Defined in `package.json` under the `"build"` key:

- **App ID:** `com.lanmessenger.app`
- **Included files:** `dist/**/*`, `electron/**/*`, `package.json`
- **Base path:** `./` (set in `vite.config.js` for correct asset resolution in production)

---

## 8. Troubleshooting

### `sqlite3` installation fails

The `sqlite3` package requires native compilation. Ensure you have:
- **Windows:** Visual Studio Build Tools + Python
- **Linux:** `build-essential`, `python3`

```bash
# Windows (from an admin PowerShell)
npm install --global windows-build-tools

# Then retry
npm install
```

### Port 5000 already in use

Another instance or application is using port 5000. Either:
- Close the conflicting process
- Change `const PORT = 5000` in `electron/main.js`

### Peers can't connect

1. Ensure both machines are on the **same LAN subnet**.
2. Check that **port 5000** is allowed through the firewall on both machines.
3. Verify the IP address is correct (use `ipconfig` on Windows or `ip addr` on Linux).

### Messages not appearing

- Check the browser DevTools console (Electron dev mode) for errors.
- Verify the peer's Socket.io server is running (check for "LAN Messenger server listening on port 5000" in the console).
- Ensure `contextIsolation` is `true` and `preload.js` is loading correctly.

### Files not displaying

- The Express file server runs on the same port (5000). Verify it's accessible: `http://localhost:5000/files/`
- Check that the `<userData>/files/` directory exists and has write permissions.

---

*Last updated: June 2026*
