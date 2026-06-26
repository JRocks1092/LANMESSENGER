import React, { useState, useRef, useEffect } from 'react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { Copy, Check, Send, Code, Trash2 } from 'lucide-react';

const CodeBlock = ({ inline, className, children, ...props }) => {
  const [copied, setCopied] = useState(false);
  const match = /language-(\w+)/.exec(className || '');
  const lang = match ? match[1] : '';

  const handleCopy = () => {
    navigator.clipboard.writeText(String(children).replace(/\n$/, ''));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!inline && match) {
    return (
      <div className="code-container">
        <div className="code-header">
          <span>{lang}</span>
          <button className="copy-btn" onClick={handleCopy} title="Copy code">
            {copied ? <Check size={14} /> : <Copy size={14} />}
          </button>
        </div>
        <SyntaxHighlighter
          style={vscDarkPlus}
          language={lang}
          PreTag="div"
          {...props}
        >
          {String(children).replace(/\n$/, '')}
        </SyntaxHighlighter>
      </div>
    );
  }

  return (
    <code className={className} {...props}>
      {children}
    </code>
  );
};

export default function Chat({ peers, messages, onSendMessage, activeChat, onClearMessages }) {
  const [input, setInput] = useState('');
  const [isCodeMode, setIsCodeMode] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const triggerSend = () => {
    if (input.trim()) {
      let finalContent = input.trim();
      if (isCodeMode) {
        finalContent = `\n\`\`\`\n${finalContent}\n\`\`\`\n`;
      }
      onSendMessage(finalContent);
      setInput('');
      setIsCodeMode(false);
    } else {
      // Allow sending just files
      onSendMessage('');
    }
  };

  const handleSend = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      triggerSend();
    }
  };

  const filteredMessages = messages.filter(m => {
    if (activeChat === 'general') return m.chat === 'general' || !m.chat;
    // If private chat, show messages where sender is peer and chat is my IP, OR sender is me and chat is peer IP
    // But since backend might just use 'chat' field:
    return m.chat === activeChat || (m.sender_ip === activeChat && m.chat === 'localhost');
  });

  const getSenderName = (ip) => {
    if (ip === 'localhost') return 'Me';
    const peer = peers.find(p => p.ip === ip);
    return peer ? peer.nickname : ip;
  };

  const getSenderAvatar = (ip) => {
    const name = getSenderName(ip);
    return name.charAt(0).toUpperCase();
  };

  const chatName = activeChat === 'general' ? 'general' : (peers.find(p => p.ip === activeChat)?.nickname || activeChat);

  return (
    <div className="chat-area">
      <div className="chat-header">
        <span># {chatName}</span>
        <button className="action-btn" onClick={onClearMessages} title="Clear Chat">
          <Trash2 size={18} />
        </button>
      </div>
      
      <div className="message-list">
        {filteredMessages.map((msg) => (
          <div key={msg.id} className="message">
            <div className="message-avatar">
              {getSenderAvatar(msg.sender_ip)}
            </div>
            <div className="message-content-wrapper">
              <div className="message-header">
                <span className="message-sender">{getSenderName(msg.sender_ip)}</span>
                <span className="message-timestamp">
                  {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
              <div className="message-text">
                <Markdown 
                  remarkPlugins={[remarkGfm]}
                  components={{ code: CodeBlock }}
                >
                  {msg.content}
                </Markdown>
              </div>
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      <div className="chat-input-wrapper">
        <div className="chat-input-container">
          <textarea
            className="chat-input"
            placeholder={`Message #${chatName}...`}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleSend}
            rows={1}
          />
          <div className="chat-input-actions">
            <button 
              className={`action-btn ${isCodeMode ? 'active' : ''}`} 
              onClick={() => setIsCodeMode(!isCodeMode)}
              title="Code Mode"
            >
              <Code size={20} />
            </button>
            <button 
              className="action-btn" 
              onClick={triggerSend}
              title="Send"
            >
              <Send size={20} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
