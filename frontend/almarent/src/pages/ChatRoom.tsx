import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getMessages, sendMessage } from '../api/chat';
import { useAuth } from '../context/AuthContext';
import type { Message } from '../types';
import { formatDateTime } from '../utils/format';

export const ChatRoom = () => {
  const { id = '' } = useParams();
  const { user, token } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [sendError, setSendError] = useState('');
  const [loadError, setLoadError] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!token || !id) return;

    let interval: number | undefined;
    let cancelled = false;

    const load = async () => {
      try {
        const data = await getMessages(id, token);
        if (!cancelled && Array.isArray(data)) {
          setMessages(data);
          setLoadError('');
        }
      } catch (error) {
        if (!cancelled) setLoadError(error instanceof Error ? error.message : 'Не удалось загрузить сообщения.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    const start = () => {
      void load();
      interval = window.setInterval(() => void load(), 4000);
    };
    const stop = () => {
      if (interval) window.clearInterval(interval);
      interval = undefined;
    };
    const onVisibility = () => (document.hidden ? stop() : start());

    start();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelled = true;
      stop();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [id, token]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSend = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!content.trim() || !token || !id) return;
    setSendError('');
    try {
      const message = await sendMessage(id, content.trim(), token);
      setMessages(current => [...current, message]);
      setContent('');
    } catch (error) {
      setSendError(error instanceof Error ? error.message : 'Не удалось отправить сообщение.');
    }
  };

  return (
    <div className="chat-page">
      <Link to="/chats" className="btn btn-ghost btn-sm" style={{ marginBottom: '0.8rem' }}>← К чатам</Link>

      <div className="chat-window">
        <div className="chat-window-head">
          <div className="chat-avatar" aria-hidden="true">Д</div>
          <div>
            <div className="chat-item-title">Диалог по объявлению</div>
            <div className="chat-item-meta">Сообщения обновляются автоматически</div>
          </div>
        </div>

        <div className="chat-messages">
          {loading ? (
            <div className="loading-block"><span className="spinner" /> Загружаем сообщения…</div>
          ) : messages.length === 0 ? (
            <div className="empty-state" style={{ padding: '2rem 1rem' }}>
              <div className="empty-state-icon" aria-hidden="true">💬</div>
              <div className="empty-state-title">Диалог начат</div>
              <p className="empty-state-text">Напишите первое сообщение — арендодатель получит его здесь.</p>
            </div>
          ) : (
            messages.map(message => {
              const isMe = message.sender_id === user?.id;
              return (
                <div className={`message-row${isMe ? ' is-me' : ''}`} key={message.id}>
                  <div className="bubble">{message.content}</div>
                  <span className="bubble-time">{formatDateTime(message.created_at)}</span>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {(loadError || sendError) && (
          <div className="form-alert" role="alert" style={{ margin: '0 0.8rem' }}>{loadError || sendError}</div>
        )}

        <form className="chat-form" onSubmit={handleSend}>
          <input
            className="input"
            value={content}
            onChange={event => {
              setContent(event.target.value);
              setSendError('');
            }}
            placeholder="Сообщение…"
            maxLength={4000}
            aria-label="Текст сообщения"
          />
          <button type="submit" className="btn btn-primary" disabled={!content.trim()}>Отправить</button>
        </form>
      </div>
    </div>
  );
};
