import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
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
import type { Booking, BookingEvent, InspectionCompare } from '../api/bookings';
import { EmptyState } from '../components/EmptyState';
import { StatusBadge } from '../components/StatusBadge';
import { formatDate, formatDateTime, formatPrice, nightsBetween, roleLabel, statusLabel } from '../utils/format';

const ROOMS = ['Прихожая', 'Комната', 'Кухня', 'Санузел', 'Балкон'];
const MIN_PHOTOS = 3;
const MAX_PHOTOS = 10;

type ActingRole = 'tenant' | 'landlord' | 'moderator';

interface InspectionFile {
  file: File;
  room: string;
  note: string;
}

const errorMessage = (error: unknown, fallback: string): string =>
  error instanceof Error && error.message ? error.message : fallback;

export const BookingTrustStay = () => {
  const { id = '' } = useParams();
  const { token, user } = useAuth();

  const [booking, setBooking] = useState<Booking | null>(null);
  const [events, setEvents] = useState<BookingEvent[]>([]);
  const [compare, setCompare] = useState<InspectionCompare | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');
  const [busyAction, setBusyAction] = useState('');

  const [inspectionType, setInspectionType] = useState<'checkin' | 'checkout'>('checkin');
  const [photos, setPhotos] = useState<InspectionFile[]>([]);
  const [inspectionBusy, setInspectionBusy] = useState(false);

  const [dispute, setDispute] = useState({ reason: '', amount: '' });
  const [resolution, setResolution] = useState('');
  const [review, setReview] = useState({ rating: 5, text: '' });
  const [reviewed, setReviewed] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setLoadError('');
    try {
      const [bookingData, eventsData, compareData] = await Promise.all([
        getBooking(id, token),
        getBookingEvents(id, token),
        compareInspection(id, token),
      ]);
      setBooking(bookingData);
      setEvents(Array.isArray(eventsData) ? eventsData : []);
      setCompare(compareData);
      setDispute(current => ({
        reason: current.reason,
        amount: current.amount || String(Math.round(bookingData.deposit)),
      }));
    } catch (error) {
      setBooking(null);
      setLoadError(errorMessage(error, 'Не удалось загрузить бронирование.'));
    } finally {
      setLoading(false);
    }
  }, [id, token]);

  useEffect(() => {
    void load();
  }, [load]);

  const actingRole: ActingRole | null = !booking
    ? null
    : user?.role === 'moderator'
      ? 'moderator'
      : user?.id === booking.guest_id
        ? 'tenant'
        : user?.id === booking.host_id
          ? 'landlord'
          : null;

  const runAction = async (action: string) => {
    if (!token || busyAction) return;
    setBusyAction(action);
    setActionError('');
    setNotice('');
    try {
      const result = await bookingAction(id, action, token);
      setNotice(`Статус обновлён: ${statusLabel[result.status] ?? result.status}.`);
      await load();
    } catch (error) {
      setActionError(errorMessage(error, 'Не удалось выполнить действие.'));
    } finally {
      setBusyAction('');
    }
  };

  const addFiles = (files: FileList | null) => {
    if (!files) return;
    const roomStart = photos.length;
    const next = Array.from(files)
      .slice(0, MAX_PHOTOS - photos.length)
      .map((file, index) => ({
        file,
        room: ROOMS[(roomStart + index) % ROOMS.length],
        note: '',
      }));
    setPhotos(current => [...current, ...next]);
    setActionError('');
  };

  const submitInspection = async (type: 'checkin' | 'checkout') => {
    if (!token) return;
    if (photos.length < MIN_PHOTOS) {
      setActionError(`Загрузите минимум ${MIN_PHOTOS} фото — по одному на комнату.`);
      return;
    }
    const form = new FormData();
    form.append('type', type);
    form.append('rooms', JSON.stringify(photos.map(photo => photo.room)));
    form.append('notes', JSON.stringify(photos.map(photo => photo.note)));
    photos.forEach(photo => form.append('photos', photo.file));

    setInspectionBusy(true);
    setActionError('');
    setNotice('');
    try {
      await uploadInspection(id, form, token);
      setNotice(type === 'checkin' ? 'Фото-акт заселения сохранён.' : 'Фото-акт выезда сохранён.');
      setPhotos([]);
      await load();
    } catch (error) {
      setActionError(errorMessage(error, 'Не удалось сохранить фото-акт.'));
    } finally {
      setInspectionBusy(false);
    }
  };

  const submitDispute = async () => {
    if (!token) return;
    if (!dispute.reason.trim()) {
      setActionError('Опишите причину спора.');
      return;
    }
    const amount = Number(dispute.amount);
    if (!Number.isFinite(amount) || amount < 0) {
      setActionError('Сумма удержания должна быть неотрицательным числом.');
      return;
    }
    setBusyAction('dispute');
    setActionError('');
    setNotice('');
    try {
      await openDispute(id, dispute.reason.trim(), amount, [], token);
      setNotice('Спор открыт. Его рассмотрит модератор.');
      setDispute({ reason: '', amount: '' });
      await load();
    } catch (error) {
      setActionError(errorMessage(error, 'Не удалось открыть спор.'));
    } finally {
      setBusyAction('');
    }
  };

  const submitResolution = async () => {
    if (!token) return;
    if (!resolution.trim()) {
      setActionError('Опишите решение по спору.');
      return;
    }
    setBusyAction('resolve');
    setActionError('');
    setNotice('');
    try {
      await resolveDispute(id, resolution.trim(), token);
      setNotice('Спор закрыт.');
      setResolution('');
      await load();
    } catch (error) {
      setActionError(errorMessage(error, 'Не удалось закрыть спор.'));
    } finally {
      setBusyAction('');
    }
  };

  const submitReview = async () => {
    if (!token || reviewed) return;
    setBusyAction('review');
    setActionError('');
    setNotice('');
    try {
      await addReview(id, review.rating, review.text.trim(), token);
      setReviewed(true);
      setNotice('Спасибо! Отзыв сохранён и станет публичным после ответа второй стороны.');
    } catch (error) {
      setActionError(errorMessage(error, 'Не удалось сохранить отзыв.'));
    } finally {
      setBusyAction('');
    }
  };

  if (loading) {
    return (
      <div className="booking-page">
        <div className="loading-block"><span className="spinner" /> Загружаем бронирование…</div>
      </div>
    );
  }

  if (!booking || loadError) {
    return (
      <div className="booking-page">
        <EmptyState
          icon="🔒"
          title="Бронирование недоступно"
          text={loadError || 'У вас нет доступа к этой брони или ссылка устарела.'}
          actionLabel="Вернуться в каталог"
          actionTo="/"
        />
      </div>
    );
  }

  const nights = booking.nights ?? nightsBetween(booking.date_from, booking.date_to);
  const status = booking.status;

  const canCancel = (status === 'pending' || status === 'held') && (actingRole === 'tenant' || actingRole === 'landlord');
  const canHold = status === 'pending' && actingRole === 'tenant';
  const canCheckin = status === 'held' && actingRole === 'tenant';
  const canCheckout = status === 'active' && actingRole === 'tenant';
  const canRelease = status === 'checked_out' && actingRole === 'landlord';
  const canDispute = status === 'checked_out' && actingRole === 'landlord';
  const canResolve = status === 'disputed' && actingRole === 'moderator';
  const canInspect = (status === 'held' || status === 'active') && (actingRole === 'tenant' || actingRole === 'landlord');
  const canReview = (status === 'checked_out' || status === 'completed') && (actingRole === 'tenant' || actingRole === 'landlord');

  const hasActions = canCancel || canHold || canCheckin || canCheckout || canRelease || canDispute;
  const hasComparePhotos = Boolean(
    compare && (Object.keys(compare.checkin).length > 0 || Object.keys(compare.checkout).length > 0),
  );

  return (
    <div className="booking-page">
      <header className="booking-header">
        <div>
          <span className="eyebrow">Trust &amp; Stay</span>
          <h1>Безопасная сделка</h1>
          <p className="booking-listing">
            <Link to={`/listings/${booking.listing_id}`}>{booking.listing_title || 'Объявление'}</Link>
            {' · '}{booking.listing_city}{booking.listing_address ? `, ${booking.listing_address}` : ''}
          </p>
        </div>
        <div className="status-line">
          <StatusBadge status={status} />
          {actingRole && <span className="hint">Ваша роль: {roleLabel[actingRole]}</span>}
        </div>
      </header>

      <div className="booking-summary-grid">
        <div className="summary-tile">
          <span>Заезд</span>
          <strong>{formatDate(booking.date_from)}</strong>
        </div>
        <div className="summary-tile">
          <span>Выезд</span>
          <strong>{formatDate(booking.date_to)}</strong>
        </div>
        <div className="summary-tile">
          <span>Суток</span>
          <strong>{nights}</strong>
        </div>
        <div className="summary-tile">
          <span>Сумма / залог</span>
          <strong className="money">{formatPrice(booking.total)}</strong>
          <span style={{ marginTop: '0.15rem' }}>залог {formatPrice(booking.deposit)}</span>
        </div>
      </div>

      {notice && <div className="form-success" role="status" style={{ marginBottom: '1rem' }}>{notice}</div>}
      {actionError && <div className="form-alert" role="alert" style={{ marginBottom: '1rem' }}>{actionError}</div>}

      <div className="trust-layout">
        <div>
          <section className="trust-card">
            <h2>Действия по брони</h2>
            {hasActions ? (
              <div className="trust-actions">
                {canHold && (
                  <button type="button" className="btn btn-primary" onClick={() => runAction('hold')} disabled={Boolean(busyAction)}>
                    {busyAction === 'hold' ? 'Блокируем…' : 'Заблокировать оплату'}
                  </button>
                )}
                {canCheckin && (
                  <button type="button" className="btn btn-accent" onClick={() => runAction('checkin')} disabled={Boolean(busyAction)}>
                    Заселиться
                  </button>
                )}
                {canCheckout && (
                  <button type="button" className="btn btn-accent" onClick={() => runAction('checkout')} disabled={Boolean(busyAction)}>
                    Оформить выезд
                  </button>
                )}
                {canRelease && (
                  <button type="button" className="btn btn-primary" onClick={() => runAction('release_deposit')} disabled={Boolean(busyAction)}>
                    Вернуть залог
                  </button>
                )}
                {canCancel && (
                  <button type="button" className="btn btn-danger" onClick={() => runAction('cancel')} disabled={Boolean(busyAction)}>
                    Отменить бронь
                  </button>
                )}
              </div>
            ) : (
              <p className="hint">Для вашей роли и текущего статуса действий нет.</p>
            )}

            {canCheckin && (
              <p className="hint" style={{ marginTop: '0.7rem' }}>
                Перед заселением загрузите фото-акт: минимум {MIN_PHOTOS} фото ниже.
              </p>
            )}
            {canDispute && (
              <p className="hint" style={{ marginTop: '0.7rem' }}>
                Если есть повреждения — откройте спор вместо возврата залога.
              </p>
            )}
          </section>

          {canInspect && (
            <section className="trust-card">
              <h2>Фото-акт</h2>
              <p className="hint" style={{ marginBottom: '0.7rem' }}>
                Загрузите от {MIN_PHOTOS} до {MAX_PHOTOS} фото (JPG, PNG, WebP) и подпишите комнаты.
                {status === 'held' ? ' Сейчас нужен акт заселения.' : ' Сейчас актуален акт выезда.'}
              </p>

              <div className="segmented" style={{ marginBottom: '0.8rem' }}>
                <button
                  type="button"
                  className={`segment${inspectionType === 'checkin' ? ' is-active' : ''}`}
                  onClick={() => setInspectionType('checkin')}
                >
                  Заселение
                </button>
                <button
                  type="button"
                  className={`segment${inspectionType === 'checkout' ? ' is-active' : ''}`}
                  onClick={() => setInspectionType('checkout')}
                >
                  Выезд
                </button>
              </div>

              <label className="btn btn-secondary btn-sm" style={{ display: 'inline-flex' }}>
                + Выбрать фото
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  hidden
                  onChange={event => {
                    addFiles(event.target.files);
                    event.target.value = '';
                  }}
                />
              </label>

              <div className="inspection-counter" style={{ margin: '0.6rem 0' }}>
                <span className={`inspection-counter${photos.length >= MIN_PHOTOS ? ' is-ready' : ''}`}>
                  {photos.length} / {MIN_PHOTOS} минимум
                </span>
              </div>

              {photos.map((photo, index) => (
                <div className="inspection-item" key={`${photo.file.name}-${index}`}>
                  <div>
                    <div className="file-name">{photo.file.name}</div>
                    <select
                      className="select"
                      value={photo.room}
                      onChange={event =>
                        setPhotos(current =>
                          current.map((item, itemIndex) =>
                            itemIndex === index ? { ...item, room: event.target.value } : item,
                          ),
                        )
                      }
                    >
                      {ROOMS.map(room => <option key={room} value={room}>{room}</option>)}
                    </select>
                  </div>
                  <div className="row">
                    <input
                      className="input"
                      placeholder="Замечание"
                      value={photo.note}
                      onChange={event =>
                        setPhotos(current =>
                          current.map((item, itemIndex) =>
                            itemIndex === index ? { ...item, note: event.target.value } : item,
                          ),
                        )
                      }
                    />
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setPhotos(current => current.filter((_, itemIndex) => itemIndex !== index))}
                      aria-label={`Удалить фото ${photo.file.name}`}
                    >
                      ×
                    </button>
                  </div>
                </div>
              ))}

              <button
                type="button"
                className="btn btn-primary"
                onClick={() => submitInspection(inspectionType)}
                disabled={inspectionBusy || photos.length < MIN_PHOTOS}
              >
                {inspectionBusy ? <><span className="spinner" /> Сохраняем…</> : 'Сохранить фото-акт'}
              </button>
            </section>
          )}

          <section className="trust-card">
            <h2>Сравнение «до / после»</h2>
            {!compare || !hasComparePhotos || compare.rooms.length === 0 ? (
              <p className="hint">Фото-акты появятся здесь после заселения и выезда.</p>
            ) : (
              <div className="compare-grid">
                {compare.rooms.map(room => {
                  const before = compare.checkin[room];
                  const after = compare.checkout[room];
                  const missing = !before || !after;
                  return (
                    <div className={`room-compare${missing ? ' missing' : ''}`} key={room}>
                      <strong>{room}</strong>
                      <div className="compare-columns">
                        {before ? <img src={before} alt={`${room}: заселение`} loading="lazy" /> : <span>Нет фото заселения</span>}
                        {after ? <img src={after} alt={`${room}: выезд`} loading="lazy" /> : <span>Нет фото выезда</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {canDispute && (
            <section className="trust-card">
              <h2>Спор по залогу</h2>
              <p className="hint" style={{ marginBottom: '0.7rem' }}>
                Опишите повреждения и сумму удержания. Решение принимает модератор.
              </p>
              <div className="stack">
                <label className="field">
                  <span className="label">Причина</span>
                  <textarea
                    className="textarea"
                    value={dispute.reason}
                    onChange={event => setDispute(current => ({ ...current, reason: event.target.value }))}
                    placeholder="Что повреждено и при каких обстоятельствах"
                    maxLength={2000}
                  />
                </label>
                <label className="field">
                  <span className="label">Сумма удержания, ₸</span>
                  <input
                    className="input"
                    type="number"
                    min={0}
                    value={dispute.amount}
                    onChange={event => setDispute(current => ({ ...current, amount: event.target.value }))}
                  />
                </label>
                <button type="button" className="btn btn-danger" onClick={submitDispute} disabled={busyAction === 'dispute'}>
                  {busyAction === 'dispute' ? 'Открываем…' : 'Открыть спор'}
                </button>
              </div>
            </section>
          )}

          {canResolve && (
            <section className="trust-card">
              <h2>Кабинет модератора</h2>
              <p className="hint" style={{ marginBottom: '0.7rem' }}>
                Изучите фото «до / после» и опишите решение. После этого бронь станет завершённой.
              </p>
              <div className="stack">
                <textarea
                  className="textarea"
                  value={resolution}
                  onChange={event => setResolution(event.target.value)}
                  placeholder="Например: удержать 5 000 ₸, остальное вернуть гостю"
                  maxLength={2000}
                />
                <button type="button" className="btn btn-primary" onClick={submitResolution} disabled={busyAction === 'resolve'}>
                  {busyAction === 'resolve' ? 'Закрываем…' : 'Закрыть спор'}
                </button>
              </div>
            </section>
          )}

          {canReview && (
            <section className="trust-card">
              <h2>Отзыв о второй стороне</h2>
              {reviewed ? (
                <p className="form-success" role="status">Отзыв уже сохранён.</p>
              ) : (
                <div className="review-form">
                  <div className="rating-row" role="radiogroup" aria-label="Оценка">
                    {[1, 2, 3, 4, 5].map(value => (
                      <button
                        key={value}
                        type="button"
                        role="radio"
                        aria-checked={review.rating === value}
                        className={`rating-star${review.rating >= value ? ' is-active' : ''}`}
                        onClick={() => setReview(current => ({ ...current, rating: value }))}
                      >
                        ★
                      </button>
                    ))}
                  </div>
                  <textarea
                    className="textarea"
                    value={review.text}
                    onChange={event => setReview(current => ({ ...current, text: event.target.value }))}
                    placeholder="Как прошла сделка? Это поможет другим арендаторам."
                    maxLength={4000}
                  />
                  <button type="button" className="btn btn-primary" onClick={submitReview} disabled={busyAction === 'review'}>
                    {busyAction === 'review' ? 'Сохраняем…' : 'Сохранить отзыв'}
                  </button>
                </div>
              )}
            </section>
          )}
        </div>

        <div>
          <section className="trust-card">
            <h2>Таймлайн</h2>
            {events.length === 0 ? (
              <p className="hint">Событий пока нет.</p>
            ) : (
              <div className="timeline">
                {events.map(event => (
                  <div className="timeline-item" key={event.id}>
                    <strong>{statusLabel[event.to_status] ?? event.to_status}</strong>
                    <span>{formatDateTime(event.created_at)}{event.comment ? ` · ${event.comment}` : ''}</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="trust-card">
            <h2>Что дальше</h2>
            <div className="trust-points" style={{ borderTop: 'none', marginTop: 0, paddingTop: 0 }}>
              <div className="trust-point"><i>✓</i>Бронь создаётся без предоплаты — сначала блокируется сумма.</div>
              <div className="trust-point"><i>✓</i>Фото-акт фиксирует состояние квартиры при заселении и выезде.</div>
              <div className="trust-point"><i>✓</i>Залог возвращается автоматически, если нет спора.</div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
