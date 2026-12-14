import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getMyChats } from '../api/chat';
import { useAuth } from '../context/AuthContext';
import type { Chat as ChatItem } from '../types';
import { EmptyState } from '../components/EmptyState';

export const Chat = () => {
  const { token } = useAuth();
  const [chats, setChats] = useState<ChatItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    setLoading(true);
    setError('');
    getMyChats(token)
      .then(data => {
        if (!cancelled) setChats(Array.isArray(data) ? data : []);
      })
      .catch(loadError => {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : 'Не удалось загрузить чаты.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <div className="chat-page">
      <span className="eyebrow">Сообщения</span>
      <h1 style={{ marginTop: '0.35rem' }}>Мои чаты</h1>

      {error && <div className="form-alert" role="alert" style={{ marginBottom: '1rem' }}>{error}</div>}

      {loading ? (
        <div className="loading-block"><span className="spinner" /> Загружаем диалоги…</div>
      ) : chats.length === 0 ? (
        <EmptyState
          icon="💬"
          title="У вас пока нет диалогов"
          text="Напишите арендодателю по объявлению — ответ придёт сюда."
          actionLabel="Найти жильё"
          actionTo="/"
        />
      ) : (
        <div className="chat-list">
          {chats.map(chat => (
            <Link key={chat.id} to={`/chats/${chat.id}`} className="chat-item">
              <div className="chat-avatar" aria-hidden="true">
                {chat.listing_title?.[0]?.toUpperCase() ?? 'A'}
              </div>
              <div className="chat-item-body">
                <div className="chat-item-title">{chat.listing_title || 'Объявление'}</div>
                <div className="chat-item-meta">
                  {chat.listing_address ? `📍 ${chat.listing_address}` : 'Диалог по объявлению'}
                </div>
              </div>
              <span className="muted" aria-hidden="true">→</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};
