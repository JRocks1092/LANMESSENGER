<p align="center">
  <img src="https://img.shields.io/badge/Electron-28.1.0-47848F?style=for-the-badge&logo=electron&logoColor=white" />
  <img src="https://img.shields.io/badge/React-18.2.0-61DAFB?style=for-the-badge&logo=react&logoColor=black" />
  <img src="https://img.shields.io/badge/Socket.io-4.7.4-010101?style=for-the-badge&logo=socket.io&logoColor=white" />
  <img src="https://img.shields.io/badge/SQLite-3-003B57?style=for-the-badge&logo=sqlite&logoColor=white" />
  <img src="https://img.shields.io/badge/Vite-5.0-646CFF?style=for-the-badge&logo=vite&logoColor=white" />
</p>

# 💬 LAN Messenger

A **Discord-inspired**, real-time messaging application built for developers on a local network. Send messages, share code snippets with syntax highlighting, and transfer files — all without an internet connection.

---

## ✨ Features

| Feature | Description |
|---|---|
| 🔌 **Peer-to-Peer LAN Chat** | Discover and communicate with peers on the same local network |
| 📢 **General & Private Channels** | Broadcast to all peers or start a private 1-on-1 conversation |
| 🖥️ **Code Sharing** | Send code snippets with full syntax highlighting and one-click copy |
| 📎 **File & Image Sharing** | Drag-and-drop files to share; images render inline in the chat |
| 📝 **Markdown Support** | Full GFM (GitHub Flavored Markdown) rendering in all messages |
| 🌙 **Discord-like Dark UI** | Beautiful, modern dark theme with smooth transitions |
| 💾 **Persistent Storage** | All peers and message history saved locally via SQLite |
| 🔒 **No Internet Required** | Everything runs on your local network — no cloud, no telemetry |

---

## 📸 Screenshots

> _Run the app locally to see the Discord-like dark theme interface with sidebar, chat, and attachment panels._

---

## 🏗️ Architecture

```
┌──────────────────────────────────────────────────┐
│                  Electron App                     │
│                                                   │
│  ┌─────────────┐   IPC Bridge   ┌──────────────┐ │
│  │   Renderer   │◄─────────────►│  Main Process │ │
│  │  (React UI)  │               │               │ │
│  │              │               │  ┌──────────┐ │ │
│  │  • Sidebar   │               │  │ SQLite   │ │ │
│  │  • Chat      │               │  │ Database │ │ │
│  │  • RightPane │               │  └──────────┘ │ │
│  └─────────────┘               │               │ │
│                                 │  ┌──────────┐ │ │
│                                 │  │Socket.io │ │ │
│                                 │  │ Server   │ │ │
│                                 │  │ (Port    │ │ │
│                                 │  │  5000)   │ │ │
│                                 │  └──────────┘ │ │
│                                 │               │ │
│                                 │  ┌──────────┐ │ │
│                                 │  │ Express  │ │ │
│                                 │  │ Static   │ │ │
│                                 │  │ Files    │ │ │
│                                 │  └──────────┘ │ │
│                                 └──────────────┘ │
└──────────────────────────────────────────────────┘
        ▲                              ▲
        │        LAN (Socket.io)       │
        ▼                              ▼
  ┌───────────┐                  ┌───────────┐
  │  Peer A   │                  │  Peer B   │
  │  (Client) │                  │  (Client) │
  └───────────┘                  └───────────┘
```

**How it works:**

1. Each instance runs both a **Socket.io server** (listening on port `5000`) and acts as a **client** that connects to known peers.
2. Messages are stored locally in an **SQLite** database per machine.
3. The React frontend communicates with the Electron main process via a secure **IPC bridge** (`preload.js` + `contextBridge`).
4. Files are served via a built-in **Express** static file server.

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** ≥ 18.x
- **npm** ≥ 9.x
- **Python** and **C++ Build Tools** (required by `sqlite3` native module — see [node-gyp prerequisites](https://github.com/nodejs/node-gyp#installation))

### Installation

```bash
# 1. Clone the repository
git clone https://github.com/JRocks1092/LANMESSENGER3.git
cd LANMESSENGER3

# 2. Install dependencies
npm install

# 3. Start in development mode
npm run electron:dev
```

### Available Scripts

| Script | Command | Description |
|---|---|---|
| **Dev Server** | `npm start` | Start Vite dev server only (frontend) |
| **Electron Dev** | `npm run electron:dev` | Start full app in dev mode (frontend + Electron) |
| **Build** | `npm run build` | Build the React frontend for production |
| **Package** | `npm run electron:build` | Build & package as distributable (`.exe` / `.AppImage`) |

---

## 📁 Project Structure

```
LANMESSENGER/
├── electron/                   # Electron main process
│   ├── main.js                 # App entry point, Socket.io server, IPC handlers, SQLite
│   └── preload.js              # Secure IPC bridge (contextBridge)
├── src/                        # React frontend (renderer)
│   ├── main.jsx                # React DOM entry point
│   ├── App.jsx                 # Root component — state management & layout
│   ├── index.css               # Global styles (Discord-like dark theme)
│   └── components/
│       ├── Sidebar.jsx         # Peer list, channel navigation, add-peer form
│       ├── Chat.jsx            # Message list, markdown rendering, code blocks
│       └── RightPane.jsx       # File drag-and-drop attachment panel
├── index.html                  # Vite HTML entry point
├── vite.config.js              # Vite bundler configuration
├── package.json                # Dependencies and build scripts
├── NetworkStructure.json       # API endpoint reference (for related backend)
└── memory.md                   # Development context notes
```

---

## 💡 Usage Guide

### Adding Peers

1. Enter the peer's **IP address** (e.g., `192.168.1.105`) and a **nickname** in the sidebar form.
2. Click **Add Peer**. The peer will appear in the sidebar.
3. Ensure the peer is also running LAN Messenger on the same network.

### Sending Messages

- Type your message in the input bar and press **Enter** (or click the send button).
- Use **Shift + Enter** for multi-line messages.
- Messages support full **GitHub Flavored Markdown**: bold, italic, lists, tables, links, etc.

### Sharing Code

1. Click the **Code** button (`</>`) in the input bar to toggle code mode.
2. Paste or type your code.
3. Press **Enter** to send. The code will render with syntax highlighting and a **copy** button.

You can also manually wrap code in triple backticks with a language tag:

````
```python
def hello():
    print("Hello, LAN!")
```
````

### Sharing Files

1. **Drag and drop** files onto the right-side **Attachments** panel.
2. Files queue up with previews and size info.
3. Send a message (with or without text) to transfer all queued files to the peer.
4. Images render inline; other files appear as download links.

### Channels

- **# General** — broadcasts to all connected peers.
- **Direct Messages** — click a peer's name to open a private conversation.

---

## 🛠️ Tech Stack

| Layer | Technology | Purpose |
|---|---|---|
| **Desktop Shell** | Electron 28 | Cross-platform native app |
| **Frontend** | React 18 + Vite 5 | Component-based UI with HMR |
| **Styling** | Vanilla CSS | Discord-inspired dark theme with Inter font |
| **Real-time Comms** | Socket.io 4.7 | Bi-directional LAN messaging |
| **File Server** | Express 4.18 | Static file serving for shared files |
| **Database** | SQLite 3 (via `sqlite3`) | Local persistent storage for peers & messages |
| **Markdown** | react-markdown + remark-gfm | Rich message rendering |
| **Code Highlighting** | react-syntax-highlighter (Prism) | VS Code Dark+ theme syntax highlighting |
| **Icons** | Lucide React | Clean, consistent iconography |

---

## 🔧 Configuration

| Setting | Location | Default | Description |
|---|---|---|---|
| Socket.io Port | `electron/main.js` (line 10) | `5000` | Port used for peer communication |
| Vite Dev Port | `vite.config.js` | `5173` | Frontend dev server port |
| Database Path | `electron/main.js` (line 13) | `<userData>/lanmessenger.db` | SQLite database file location |
| File Storage | `electron/main.js` (line 34) | `<userData>/files/` | Shared files storage directory |

---

## 📦 Building for Production

### Windows

```bash
npm run electron:build
```

Produces an **NSIS installer** and a **portable executable** in the `output/` directory.

### Linux

```bash
npm run electron:build
```

Produces an **RPM package** and an **AppImage** in the `output/` directory.

---

## 🔒 Security Notes

- **Context Isolation** is enabled — the renderer has no direct access to Node.js APIs.
- All IPC communication goes through a secure `preload.js` bridge using `contextBridge.exposeInMainWorld`.
- The app binds to `0.0.0.0` on port `5000` — ensure your firewall allows this on your LAN.
- No data leaves your local network.

---

## 🤝 Contributing

1. **Fork** this repository
2. Create a feature branch: `git checkout -b feature/my-feature`
3. Commit your changes: `git commit -m "Add my feature"`
4. Push to the branch: `git push origin feature/my-feature`
5. Open a **Pull Request**

---

## 📄 License

This project is licensed under the **ISC License** — see the [package.json](package.json) for details.

---

<p align="center">
  Built with ❤️ for developers who work together on the same network.
</p>