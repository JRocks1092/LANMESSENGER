import React, { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import Chat from './components/Chat';
import RightPane from './components/RightPane';

function App() {
  const [peers, setPeers] = useState([]);
  const [messages, setMessages] = useState([]);
  const [pendingFiles, setPendingFiles] = useState([]);
  const [activeChat, setActiveChat] = useState('general');

  useEffect(() => {
    // Initial fetch
    if (window.api) {
      window.api.getPeers().then(setPeers);
      window.api.getMessages().then(setMessages);

      // Listen for new messages
      window.api.onNewMessage((msg) => {
        setMessages((prev) => [...prev, msg]);
      });
    }
  }, []);

  const handleAddPeer = async (ip, nickname) => {
    if (window.api) {
      await window.api.savePeer({ ip, nickname });
      const updatedPeers = await window.api.getPeers();
      setPeers(updatedPeers);
    }
  };

  const handleSendMessage = async (content) => {
    if (window.api) {
      const newMsg = await window.api.sendMessage({ content, files: pendingFiles, chat: activeChat });
      setMessages((prev) => [...prev, newMsg]);
      setPendingFiles([]); // clear after send
    }
  };

  const handleClearMessages = async () => {
    if (window.api) {
      await window.api.clearMessages();
      setMessages([]);
    }
  };

  return (
    <div className="app-container">
      <Sidebar 
        peers={peers} 
        onAddPeer={handleAddPeer} 
        activeChat={activeChat} 
        setActiveChat={setActiveChat} 
      />
      <Chat 
        peers={peers} 
        messages={messages} 
        onSendMessage={handleSendMessage} 
        activeChat={activeChat}
        onClearMessages={handleClearMessages}
      />
      <RightPane 
        pendingFiles={pendingFiles} 
        setPendingFiles={setPendingFiles} 
      />
    </div>
  );
}

export default App;
