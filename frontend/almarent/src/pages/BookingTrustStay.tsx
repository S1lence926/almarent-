import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  addReview,
  bookingAction,
  compareInspection,
  getBooking,
  getBookingEvents,
  openDispute,
  resolveDispute,
  uploadInspection,
} from '../api/bookings';

const ROOMS = ['Прихожая', 'Комната', 'Кухня', 'Санузел', 'Балкон'];

export const BookingTrustStay = () => {
  const { id = '' } = useParams();
  const { token, user } = useAuth();
  const [status, setStatus] = useState('held');
  const [events, setEvents] = useState<any[]>([]);
  const [photos, setPhotos] = useState<File[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [compare, setCompare] = useState<{ rooms: string[]; checkin: Record<string, string>; checkout: Record<string, string> } | null>(null);
  const [message, setMessage] = useState('');
  const [dispute, setDispute] = useState({ reason: '', amount: '' });
  const [review, setReview] = useState({ targetId: '', rating: 5, text: '' });

  const load = async () => {
    if (!token) return;
    try {
      setEvents(await getBookingEvents(id, token));
      setCompare(await compareInspection(id, token));
      setStatus((await getBooking(id, token)).status);
    } catch (e: any) { setMessage(e.message); }
  };

  useEffect(() => { load(); }, [id, token]);

  const act = async (action: string) => {
    if (!token) return;
    try {
      const result = await bookingAction(id, action, token);
      setStatus(result.status);
      setMessage(`Статус изменён: ${result.status}`);
      await load();
    } catch (e: any) { setMessage(e.message); }
  };

  const submitInspection = async (type: 'checkin' | 'checkout') => {
    if (!token || photos.length < 3) { setMessage('Нужно загрузить минимум 3 фото'); return; }
    const form = new FormData();
    form.append('type', type);
    form.append('rooms', JSON.stringify(ROOMS.slice(0, photos.length)));
    form.append('notes', JSON.stringify(ROOMS.slice(0, photos.length).map(room => notes[room] || '')));
    photos.forEach(photo => form.append('photos', photo));
    try {
      await uploadInspection(id, type, form, token);
      setMessage('Фото-акт сохранён');
      setPhotos([]);
      await load();
    } catch (e: any) { setMessage(e.message); }
  };

  const allowed = [
    ['hold', 'Заблокировать оплату'],
    ['cancel', 'Отменить'],
    ['checkin', 'Заселиться'],
    ['checkout', 'Выехать'],
    ['release_deposit', 'Вернуть залог'],
    ['open_dispute', 'Открыть спор'],
    ['resolve', 'Решить спор'],
  ];

  return (
    <div className="container" style={{ maxWidth: 1100 }}>
      <h1>Безопасная сделка</h1>
      {message && <p className="trust-message">{message}</p>}
      <div className="trust-grid">
        <section className="trust-card">
          <h2>Статус брони</h2>
          <span className="status-pill">{status}</span>
          <div className="trust-actions">
            {allowed.map(([action, label]) => (
              <button key={action} className="btn-secondary" onClick={() => act(action)}>{label}</button>
            ))}
          </div>
        </section>

        <section className="trust-card">
          <h2>Фото-акт</h2>
          <input type="file" accept="image/*" multiple onChange={e => setPhotos(Array.from(e.target.files || []))} />
          {ROOMS.slice(0, photos.length).map(room => (
            <label className="room-field" key={room}>
              {room}
              <input value={notes[room] || ''} onChange={e => setNotes(v => ({ ...v, [room]: e.target.value }))} placeholder="Замечание" />
            </label>
          ))}
          <div className="trust-actions">
            <button className="btn-primary" onClick={() => submitInspection('checkin')}>Акт заселения</button>
            <button className="btn-secondary" onClick={() => submitInspection('checkout')}>Акт выезда</button>
          </div>
        </section>
      </div>

      <section className="trust-card">
        <h2>Сравнение «было / стало»</h2>
        <div className="compare-grid">
          {compare?.rooms.map(room => (
            <div className={`room-compare ${!compare.checkin[room] || !compare.checkout[room] ? 'missing' : ''}`} key={room}>
              <strong>{room}</strong>
              <div className="compare-columns">
                {compare.checkin[room] ? <img src={compare.checkin[room]} alt={`${room}: заселение`} /> : <span>Нет фото заселения</span>}
                {compare.checkout[room] ? <img src={compare.checkout[room]} alt={`${room}: выезд`} /> : <span>Нет фото выезда</span>}
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="trust-grid">
        <section className="trust-card">
          <h2>Спор по залогу</h2>
          <input placeholder="Причина" value={dispute.reason} onChange={e => setDispute(v => ({ ...v, reason: e.target.value }))} />
          <input type="number" placeholder="Сумма удержания" value={dispute.amount} onChange={e => setDispute(v => ({ ...v, amount: e.target.value }))} />
          <button className="btn-secondary" onClick={() => openDispute(id, dispute.reason, Number(dispute.amount), [], token!).then(load).catch((e: any) => setMessage(e.message))}>Открыть спор</button>
        </section>
        {user?.role === 'moderator' && (
          <section className="trust-card">
            <h2>Кабинет модератора</h2>
            <button className="btn-primary" onClick={() => resolveDispute(id, 'Депозит решён модератором', token!).then(load).catch((e: any) => setMessage(e.message))}>Решить спор</button>
          </section>
        )}
      </div>

      <section className="trust-card">
        <h2>Отзыв</h2>
        <input placeholder="ID пользователя-получателя" value={review.targetId} onChange={e => setReview(v => ({ ...v, targetId: e.target.value }))} />
        <select value={review.rating} onChange={e => setReview(v => ({ ...v, rating: Number(e.target.value) }))}>
          {[1,2,3,4,5].map(n => <option key={n} value={n}>{n}</option>)}
        </select>
        <textarea placeholder="Текст отзыва" value={review.text} onChange={e => setReview(v => ({ ...v, text: e.target.value }))} />
        <button className="btn-primary" onClick={() => addReview(id, review.targetId, review.rating, review.text, token!).then(load).catch((e: any) => setMessage(e.message))}>Сохранить отзыв</button>
      </section>

      <section className="trust-card">
        <h2>Таймлайн брони</h2>
        {events.map(event => (
          <div className="timeline-item" key={event.id}>
            <strong>{event.from_status} → {event.to_status}</strong>
            <span>{event.comment || 'Переход статуса'}</span>
          </div>
        ))}
      </section>
    </div>
  );
};
