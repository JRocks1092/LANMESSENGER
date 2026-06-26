import React, { useState } from 'react';

export default function Sidebar({ peers, onAddPeer, activeChat, setActiveChat }) {
  const [ip, setIp] = useState('');
  const [nickname, setNickname] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (ip && nickname) {
      onAddPeer(ip, nickname);
      setIp('');
      setNickname('');
    }
  };

  return (
    <div className="sidebar">
      <div className="sidebar-header">
        LAN Messenger
      </div>
      <div className="peer-list">
        <div 
          className={`peer-item ${activeChat === 'general' ? 'active-chat' : ''}`}
          onClick={() => setActiveChat('general')}
        >
          <div className="peer-avatar" style={{ backgroundColor: '#2b2d31', border: '1px solid var(--border-color)' }}>
            #
          </div>
          <div className="peer-info">
            <span className="peer-nickname">General Chat</span>
            <span className="peer-ip">All Peers</span>
          </div>
        </div>
        
        {peers.map((peer) => (
          <div 
            key={peer.ip} 
            className={`peer-item ${activeChat === peer.ip ? 'active-chat' : ''}`}
            onClick={() => setActiveChat(peer.ip)}
          >
            <div className="peer-avatar">
              {peer.nickname.charAt(0).toUpperCase()}
            </div>
            <div className="peer-info">
              <span className="peer-nickname">{peer.nickname}</span>
              <span className="peer-ip">{peer.ip}</span>
            </div>
          </div>
        ))}
      </div>
      <form className="add-peer-form" onSubmit={handleSubmit}>
        <input 
          className="input-field" 
          placeholder="IP Address (e.g. 192.168.1.5)" 
          value={ip} 
          onChange={(e) => setIp(e.target.value)} 
        />
        <input 
          className="input-field" 
          placeholder="Nickname" 
          value={nickname} 
          onChange={(e) => setNickname(e.target.value)} 
        />
        <button type="submit" className="btn-primary">Add Peer</button>
      </form>
    </div>
  );
}
