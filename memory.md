# Memory File for Claude/Antigravity

## Overview
This file serves as a persistent context for the LAN Messenger project. It is intended for developers working together on a local network.

## Architecture Decisions
- **Framework**: Electron wrapping a React frontend (Vite) and Node.js backend.
- **Styling**: Vanilla CSS with modern, dark-mode, Discord-like aesthetics.
- **Communication**: Socket.io for real-time LAN communication. The Electron Main Process acts as both server (listening) and client (connecting).
- **Data Storage**: SQLite for robust local storage of peers and messages.
- **Developer Features**: Markdown rendering with syntax highlighting and copy-to-clipboard functionality for code blocks.

## Current State
- Scaffolded project structure.
- Initializing `package.json` and installing dependencies.
- Developing backend (SQLite + Express + Socket.io in Electron Main Process).
- Developing frontend (React + Markdown/Code Highlighting).

## To-Do
- [ ] Complete `electron/main.js` setup with database and Socket.io.
- [ ] Create React UI for sidebar and chat.
- [ ] Add copyable code block rendering.
