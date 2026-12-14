import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getAvailability, getListing } from '../api/listings';
import { createBooking } from '../api/bookings';
import { startChat } from '../api/chat';
import { addFavorite, checkFavorite, removeFavorite } from '../api/favorites';
import type { BusyRange, Listing } from '../types';
import { useAuth } from '../context/AuthContext';
import { ListingMap } from '../components/ListingMap';
import { formatDate, formatPrice, nightsBetween, quote, rangesOverlap, roomsLabel, todayISO } from '../utils/format';

export const ListingDetail = () => {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { token, user, isAuthenticated } = useAuth();

  const [listing, setListing] = useState<Listing | null>(null);
  const [busy, setBusy] = useState<BusyRange[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [activePhoto, setActivePhoto] = useState(0);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [bookingError, setBookingError] = useState('');
  const [bookingBusy, setBookingBusy] = useState(false);

  const [isFavorite, setIsFavorite] = useState(false);
  const [favoriteBusy, setFavoriteBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError('');

    Promise.all([getListing(id), getAvailability(id).catch(() => ({ busy: [] as BusyRange[] }))])
      .then(([data, availability]) => {
        if (cancelled) return;
        setListing(data);
        setBusy(Array.isArray(availability.busy) ? availability.busy : []);
        setActivePhoto(0);
      })
      .catch(error => {
        if (cancelled) return;
        setListing(null);
        setLoadError(error instanceof Error ? error.message : 'Не удалось загрузить объявление.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    if (!token || !listing) {
      setIsFavorite(false);
      return;
    }
    let cancelled = false;
    checkFavorite(listing.id, token)
      .then(result => {
        if (!cancelled) setIsFavorite(result.is_favorite);
      })
      .catch(() => {
        if (!cancelled) setIsFavorite(false);
      });
    return () => {
      cancelled = true;
    };
  }, [listing, token]);

  const nights = useMemo(() => nightsBetween(dateFrom, dateTo), [dateFrom, dateTo]);
  const price = useMemo(
    () => (listing ? quote(listing.price, nights) : { total: 0, deposit: 0 }),
    [listing, nights],
  );

  const conflict = useMemo(
    () => (dateFrom && dateTo ? busy.find(range => rangesOverlap(dateFrom, dateTo, range.from, range.to)) : undefined),
    [busy, dateFrom, dateTo],
  );

  const isOwner = Boolean(user && listing && user.id === listing.owner_id);

  const handleBooking = async () => {
    if (!isAuthenticated || !token) {
      navigate('/login', { state: { from: `/listings/${id}` } });
      return;
    }
    if (!listing) return;
    if (!dateFrom || !dateTo) {
      setBookingError('Укажите даты заезда и выезда.');
      return;
    }
    if (dateFrom < todayISO()) {
      setBookingError('Дата заезда не может быть в прошлом.');
      return;
    }
    if (nights <= 0) {
      setBookingError('Дата выезда должна быть позже даты заезда.');
      return;
    }
    if (conflict) {
      setBookingError(`Выбранные даты пересекаются с занятым периодом ${formatDate(conflict.from)} — ${formatDate(conflict.to)}.`);
      return;
    }

    setBookingBusy(true);
    setBookingError('');
    try {
      const booking = await createBooking(
        { listing_id: listing.id, date_from: dateFrom, date_to: dateTo },
        token,
      );
      navigate(`/bookings/${booking.id}`);
    } catch (error) {
      setBookingError(error instanceof Error ? error.message : 'Не удалось создать бронь.');
    } finally {
      setBookingBusy(false);
    }
  };

  const handleContact = async () => {
    if (!isAuthenticated || !token) {
      navigate('/login', { state: { from: `/listings/${id}` } });
      return;
    }
    if (!listing) return;
    try {
      const chat = await startChat(listing.id, token);
      navigate(`/chats/${chat.id}`);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Не удалось начать чат.');
    }
  };

  const toggleFavorite = async () => {
    if (!token || !listing || favoriteBusy) return;
    setFavoriteBusy(true);
    try {
      if (isFavorite) {
        await removeFavorite(listing.id, token);
        setIsFavorite(false);
      } else {
        await addFavorite(listing.id, token);
        setIsFavorite(true);
      }
    } catch {
      // Тихо игнорируем: карточка просто сохранит прежнее состояние.
    } finally {
      setFavoriteBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="detail">
        <div className="skeleton-img" style={{ aspectRatio: '16 / 9', maxHeight: 500 }} />
        <div className="stack" style={{ marginTop: '1.5rem' }}>
          <div className="skeleton-line skeleton-line--title" />
          <div className="skeleton-line" style={{ width: '40%' }} />
          <div className="skeleton-line" style={{ width: '70%' }} />
        </div>
      </div>
    );
  }

  if (!listing || loadError) {
    return (
      <div className="detail">
        <div className="empty-state">
          <div className="empty-state-icon" aria-hidden="true">⌕</div>
          <div className="empty-state-title">Объявление недоступно</div>
          <p className="empty-state-text">{loadError || 'Возможно, его сняли с публикации или ссылка устарела.'}</p>
          <Link to="/" className="btn btn-primary">Вернуться в каталог</Link>
        </div>
      </div>
    );
  }

  const amenities = [
    listing.has_furniture && { icon: '🛋', label: 'Мебель' },
    listing.has_wifi && { icon: '📶', label: 'Wi-Fi' },
    listing.has_washer && { icon: '🧺', label: 'Бытовая техника' },
  ].filter((item): item is { icon: string; label: string } => Boolean(item));

  return (
    <div className="detail">
      <nav className="detail-crumbs" aria-label="Хлебные крошки">
        <Link to="/">Каталог</Link>
        <span>→</span>
        <Link to={`/?city=${encodeURIComponent(listing.city)}`}>{listing.city}</Link>
        <span>→</span>
        <span>{listing.district}</span>
      </nav>

      <div className="gallery">
        {listing.photos.length > 0 ? (
          <>
            <div className="gallery-main">
              <img src={listing.photos[activePhoto]} alt={`${listing.title} — фото ${activePhoto + 1}`} />
              {listing.status !== 'active' && <span className="listing-badge">Снято с публикации</span>}
            </div>
            {listing.photos.length > 1 && (
              <div className="gallery-thumbs" role="list">
                {listing.photos.map((photo, index) => (
                  <button
                    key={photo}
                    type="button"
                    role="listitem"
                    className={`gallery-thumb${index === activePhoto ? ' is-active' : ''}`}
                    onClick={() => setActivePhoto(index)}
                    aria-label={`Показать фото ${index + 1}`}
                    aria-pressed={index === activePhoto}
                  >
                    <img src={photo} alt="" loading="lazy" />
                  </button>
                ))}
              </div>
            )}
          </>
        ) : (
          <div className="gallery-main">
            <div className="gallery-placeholder">AlmaRent · {listing.city}</div>
          </div>
        )}
      </div>

      <div className="detail-grid">
        <div>
          <header className="detail-head">
            <span className="eyebrow">{listing.city} · {listing.district}</span>
            <h1 className="detail-title">{listing.title}</h1>
            <p className="detail-address">📍 {listing.address}</p>
          </header>

          <div className="detail-section">
            <h3>О жилье</h3>
            <p className="lead">{listing.description || 'Арендодатель пока не добавил описание.'}</p>
          </div>

          <div className="detail-section">
            <h3>Характеристики</h3>
            <div className="spec-grid">
              <div className="spec"><span>Комнат</span><span>{roomsLabel(listing.rooms)}</span></div>
              <div className="spec"><span>Этаж</span><span>{listing.floor ?? '—'}</span></div>
              <div className="spec"><span>Город</span><span>{listing.city}</span></div>
              <div className="spec"><span>Район</span><span>{listing.district}</span></div>
            </div>
          </div>

          {amenities.length > 0 && (
            <div className="detail-section">
              <h3>Удобства</h3>
              <div className="amenities">
                {amenities.map(item => (
                  <span className="amenity" key={item.label}>
                    <span aria-hidden="true">{item.icon}</span>{item.label}
                  </span>
                ))}
              </div>
            </div>
          )}

          {typeof listing.latitude === 'number' && typeof listing.longitude === 'number' && (
            <div className="detail-section">
              <h3>Расположение</h3>
              <ListingMap lat={listing.latitude} lng={listing.longitude} title={listing.title} />
            </div>
          )}
        </div>

        <aside className="panel booking-card">
          <div className="price-line">
            <strong>{formatPrice(listing.price)}</strong>
            <span>/ месяц</span>
          </div>
          <p className="hint">Стоимость за сутки рассчитывается как цена за 30 дней.</p>

          {isOwner ? (
            <>
              <div className="owner-note">Это ваше объявление. Бронировать собственное жильё нельзя.</div>
              <Link to="/my-listings" className="btn btn-secondary btn-block">Управлять объявлением</Link>
            </>
          ) : listing.status !== 'active' ? (
            <>
              <div className="owner-note">Объявление снято с публикации — бронирование недоступно.</div>
              <Link to="/" className="btn btn-secondary btn-block">Смотреть другие варианты</Link>
            </>
          ) : (
            <>
              <div className="date-grid">
                <label className="field">
                  <span className="label">Заезд</span>
                  <input
                    className="input"
                    type="date"
                    value={dateFrom}
                    min={todayISO()}
                    onChange={event => {
                      setDateFrom(event.target.value);
                      setBookingError('');
                      if (dateTo && event.target.value >= dateTo) setDateTo('');
                    }}
                  />
                </label>
                <label className="field">
                  <span className="label">Выезд</span>
                  <input
                    className="input"
                    type="date"
                    value={dateTo}
                    min={dateFrom || todayISO()}
                    onChange={event => {
                      setDateTo(event.target.value);
                      setBookingError('');
                    }}
                  />
                </label>
              </div>

              {busy.length > 0 && (
                <div className="busy-list" aria-label="Занятые даты">
                  <span className="label">Уже занято</span>
                  {busy.slice(0, 4).map(range => (
                    <div key={`${range.from}-${range.to}`} className="busy-item">
                      <span>{formatDate(range.from)} — {formatDate(range.to)}</span>
                    </div>
                  ))}
                </div>
              )}

              {nights > 0 && (
                <div className="booking-summary">
                  <div className="summary-row">
                    <span>{formatPrice(listing.price / 30)} × {nights} сут.</span>
                    <strong>{formatPrice(price.total)}</strong>
                  </div>
                  <div className="summary-row">
                    <span>Залог (20%)</span>
                    <strong>{formatPrice(price.deposit)}</strong>
                  </div>
                  <div className="summary-row summary-row--total">
                    <span>Итого</span>
                    <strong>{formatPrice(price.total)}</strong>
                  </div>
                </div>
              )}

              {bookingError && <p className="form-alert" role="alert">{bookingError}</p>}

              <button
                type="button"
                className="btn btn-primary btn-block"
                onClick={handleBooking}
                disabled={bookingBusy || Boolean(conflict)}
                style={{ marginTop: '0.6rem' }}
              >
                {bookingBusy ? <><span className="spinner" /> Оформляем…</> : 'Забронировать'}
              </button>

              <button type="button" className="btn btn-secondary btn-block" onClick={handleContact} style={{ marginTop: '0.5rem' }}>
                Связаться с владельцем
              </button>
            </>
          )}

          {isAuthenticated && !isOwner && (
            <button
              type="button"
              className="btn btn-ghost btn-block btn-sm"
              onClick={toggleFavorite}
              disabled={favoriteBusy}
              style={{ marginTop: '0.4rem' }}
            >
              {isFavorite ? '♥ В избранном' : '♡ Сохранить в избранное'}
            </button>
          )}

          <div className="trust-points">
            <div className="trust-point"><i>1</i>Даты проверяются на сервере — пересечения исключены</div>
            <div className="trust-point"><i>2</i>Залог 20% возвращается после фото-акта</div>
            <div className="trust-point"><i>3</i>Спор по залогу рассматривает модератор</div>
          </div>
        </aside>
      </div>
    </div>
  );
};
