import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Listing } from '../types';
import { useAuth } from '../context/AuthContext';
import { checkFavorite, addFavorite, removeFavorite } from '../api/favorites';
import { formatPrice, roomsLabel } from '../utils/format';

export const ListingCard = ({ listing }: { listing: Listing }) => {
  const { token, isAuthenticated } = useAuth();
  const [isFavorite, setIsFavorite] = useState(false);
  const [favoriteBusy, setFavoriteBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (isAuthenticated && token) {
      checkFavorite(listing.id, token)
        .then(result => {
          if (!cancelled) setIsFavorite(result.is_favorite);
        })
        .catch(() => {
          if (!cancelled) setIsFavorite(false);
        });
    } else {
      setIsFavorite(false);
    }
    return () => {
      cancelled = true;
    };
  }, [listing.id, token, isAuthenticated]);

  const toggleFavorite = async (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (!token || favoriteBusy) return;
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
      // Ошибку избранного не показываем поверх карточки — состояние просто не меняется.
    } finally {
      setFavoriteBusy(false);
    }
  };

  const photo = listing.photos?.[0];

  return (
    <Link to={`/listings/${listing.id}`} className="listing-card">
      <div className="listing-media">
        {photo ? (
          <img src={photo} alt={listing.title} loading="lazy" />
        ) : (
          <div className="listing-placeholder">
            AlmaRent
            <span>{listing.city}</span>
          </div>
        )}
        <span className="listing-badge">
          {listing.city} · {listing.district}
        </span>
        {isAuthenticated && (
          <button
            type="button"
            className={`listing-fav${isFavorite ? ' is-active' : ''}`}
            onClick={toggleFavorite}
            aria-label={isFavorite ? 'Убрать из избранного' : 'Добавить в избранное'}
            aria-pressed={isFavorite}
          >
            {isFavorite ? '♥' : '♡'}
          </button>
        )}
      </div>

      <div className="listing-body">
        <h3 className="listing-title">{listing.title}</h3>
        <p className="listing-meta">
          {roomsLabel(listing.rooms)}
          {listing.floor ? ` · ${listing.floor} этаж` : ''} · {listing.address}
        </p>
        <p className="listing-price">
          {formatPrice(listing.price)}<span> /мес</span>
        </p>
        <div className="listing-tags">
          {listing.has_furniture && <span className="tag">Мебель</span>}
          {listing.has_wifi && <span className="tag">Wi-Fi</span>}
          {listing.has_washer && <span className="tag">Техника</span>}
        </div>
      </div>
    </Link>
  );
};
