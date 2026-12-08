import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Sidebar, { SidebarProvider } from '../components/Sidebar';
import { BrandMark } from '../components/Icons';
import api from '../utils/api';
import './Chat.css';

let _id = 0;
const uid = () => ++_id;

const makeGreeting = (username) => ({
  id: uid(),
  role: 'ai',
  text: `Hey ${username} — ask me anything about workout splits, meal planning within your budget, daily study scheduling, or packaged food labels.`,
});

const TypingDots = () => (
  <div className="chat-bubble chat-bubble--ai chat-bubble--typing" aria-label="Coach is typing">
    <span className="typing-dot" />
    <span className="typing-dot" />
    <span className="typing-dot" />
  </div>
);

const Chat = () => {
  const { user } = useAuth();
  const location = useLocation();

  const [messages, setMessages] = useState(() => [makeGreeting(user?.username ?? 'there')]);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);

  useEffect(() => {
    const prefill = location.state?.prefillMessage;
    if (prefill) setInput(prefill);
  }, [location.state]);

  const bottomRef = useRef(null);
  const textareaRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, typing]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 120) + 'px';
  }, [input]);

  const sendMessage = useCallback(async () => {
    const text = input.trim();
    if (!text || typing) return;

    const userMsg = { id: uid(), role: 'user', text };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setTyping(true);

    if (textareaRef.current) textareaRef.current.style.height = 'auto';

    try {
      const res = await api.post('/chat', { message: text });
      setMessages((prev) => [...prev, { id: uid(), role: 'ai', text: res.data.reply }]);
    } catch (err) {
      const errText = err.response?.data?.message || 'Something went wrong. Please try again.';
      setMessages((prev) => [...prev, { id: uid(), role: 'ai', text: errText, isError: true }]);
    } finally {
      setTyping(false);
    }
  }, [input, typing]);

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <SidebarProvider>
      <div className="dashboard">
        <Sidebar />

        <div className="dashboard__body">
          <Sidebar.Topbar />

          <div className="chat">
            <div className="chat__header">
              <div className="chat__header-avatar" aria-hidden="true">
                <BrandMark size={18} />
              </div>
              <div>
                <p className="chat__header-name">LifeLift Coach</p>
                <p className="chat__header-status">
                  <span className="chat__status-dot" aria-hidden="true" />
                  Ready
                </p>
              </div>
            </div>

            <div className="chat__messages" role="log" aria-live="polite" aria-label="Chat messages">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`chat__row chat__row--${msg.role}`}
                >
                  {msg.role === 'ai' && (
                    <div className="chat__avatar" aria-hidden="true">
                      <BrandMark size={14} />
                    </div>
                  )}
                  <div
                    className={[
                      'chat-bubble',
                      `chat-bubble--${msg.role}`,
                      msg.isError ? 'chat-bubble--error' : '',
                    ].join(' ')}
                  >
                    {msg.text.split('\n').map((line, i) => (
                      <React.Fragment key={i}>
                        {line}
                        {i < msg.text.split('\n').length - 1 && <br />}
                      </React.Fragment>
                    ))}
                  </div>
                  {msg.role === 'user' && (
                    <div className="chat__avatar chat__avatar--user" aria-hidden="true">
                      {user?.username?.[0]?.toUpperCase() ?? 'U'}
                    </div>
                  )}
                </div>
              ))}

              {typing && (
                <div className="chat__row chat__row--ai">
                  <div className="chat__avatar" aria-hidden="true">
                    <BrandMark size={14} />
                  </div>
                  <TypingDots />
                </div>
              )}

              <div ref={bottomRef} />
            </div>

            <div className="chat__input-area">
              <textarea
                ref={textareaRef}
                className="chat__input"
                placeholder="Ask about workouts, meals, or study schedule…"
                value={input}
                rows={1}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                aria-label="Message input"
                disabled={typing}
              />
              <button
                className="chat__send"
                onClick={sendMessage}
                disabled={!input.trim() || typing}
                aria-label="Send message"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
                  strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                  width="18" height="18" aria-hidden="true">
                  <line x1="22" y1="2" x2="11" y2="13" />
                  <polygon points="22 2 15 22 11 13 2 9 22 2" />
                </svg>
              </button>
            </div>

            <p className="chat__hint">Enter to send · Shift+Enter for new line</p>
          </div>
        </div>
      </div>
    </SidebarProvider>
  );
};

export default Chat;
