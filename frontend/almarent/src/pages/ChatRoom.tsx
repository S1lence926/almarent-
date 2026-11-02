import { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getMessages, sendMessage } from '../api/chat';
import { useAuth } from '../context/AuthContext';
import { EmptyState } from '../components/EmptyState';

interface Message {
  id: string;
  chat_id: string;
  sender_id: string;
  content: string;
  created_at: string;
}

export const ChatRoom = () => {
  const { id } = useParams();
  const { user, token } = useAuth();
  const navigate = useNavigate();
  const [messages, setMessages] = useState<Message[]>([]);
  const [content, setContent] = useState('');
  const [sendError, setSendError] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  // Polling паузится, пока вкладка скрыта
  useEffect(() => {
    if (!token || !id) return;

    let interval: number | undefined;
    const load = async () => {
      try {
        const data = await getMessages(id, token);
        if (Array.isArray(data)) setMessages(data);
      } catch { /* 401 обработан в client.ts */ }
    };
    const start = () => { load(); interval = window.setInterval(load, 3000); };
    const stop = () => { if (interval) window.clearInterval(interval); interval = undefined; };

    start();
    const onVisibility = () => (document.hidden ? stop() : start());
    document.addEventListener('visibilitychange', onVisibility);
    return () => { stop(); document.removeEventListener('visibilitychange', onVisibility); };
  }, [id, token]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() || !token || !id) return;
    setSendError('');
    try {
      const msg = await sendMessage(id, content.trim(), token);
      setMessages(m => [...m, msg]);
      setContent('');
    } catch (err: any) {
      setSendError(err?.message || 'Не удалось отправить сообщение');
    }
  };

  const formatTime = (iso: string) => {
    try {
      return new Date(iso).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
    } catch { return ''; }
  };

  if (!token) {
    return (
      <div className="container">
        <EmptyState icon="🔐" title="Войдите, чтобы продолжить диалог" actionLabel="Войти" actionTo="/login" />
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '700px', margin: '2rem auto', padding: '1.5rem', display: 'flex', flexDirection: 'column', height: '75vh' }}>
      <button onClick={() => navigate('/chats')} style={{ alignSelf: 'flex-start', background: 'none', border: 'none', color: 'var(--ink-soft)', cursor: 'pointer', marginBottom: '1rem', fontSize: '0.9rem' }}>
        ← Назад к чатам
      </button>

      <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '1rem', padding: '1rem', background: 'var(--surface)', borderRadius: '12px', border: '1px solid var(--border)' }}>
        {messages.length === 0 ? (
          <EmptyState icon="💬" title="Диалог начат" text="Напишите первое сообщение арендодателю." />
        ) : (
          messages.map(m => {
            const isMe = m.sender_id === user?.id;
            return (
              <div key={m.id} style={{ alignSelf: isMe ? 'flex-end' : 'flex-start', maxWidth: '75%' }}>
                <div style={{ padding: '0.6rem 1rem', borderRadius: '14px', background: isMe ? 'var(--terracotta)' : 'var(--pine-light)', color: isMe ? '#fff' : 'var(--ink)', fontSize: '0.9rem', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                  {m.content}
                </div>
                <div style={{ fontSize: '0.7rem', color: 'var(--ink-soft)', marginTop: '2px', textAlign: isMe ? 'right' : 'left' }}>
                  {formatTime(m.created_at)}
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {sendError && <p className="field-error-text" role="alert">{sendError}</p>}

      <form onSubmit={handleSend} style={{ display: 'flex', gap: '0.75rem' }}>
        <input
          value={content}
          onChange={e => { setContent(e.target.value); setSendError(''); }}
          placeholder="Сообщение…"
          maxLength={4000}
          style={{ flex: 1, padding: '0.75rem 1rem', borderRadius: '999px', border: '1px solid var(--border)', fontFamily: 'var(--font-body)' }}
        />
        <button type="submit" disabled={!content.trim()}
          style={{ padding: '0.75rem 1.5rem', borderRadius: '999px', background: content.trim() ? 'var(--terracotta)' : 'var(--border)', color: '#fff', border: 'none', cursor: content.trim() ? 'pointer' : 'not-allowed', fontWeight: 600 }}>
          ➤
        </button>
      </form>
    </div>
  );
};