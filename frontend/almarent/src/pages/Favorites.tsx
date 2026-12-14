import { useEffect, useState } from 'react';
import { ListingCard } from '../components/ListingCard';
import { EmptyState } from '../components/EmptyState';
import { ListingSkeleton } from '../components/ListingSkeleton';
import { getMyFavorites } from '../api/favorites';
import { useAuth } from '../context/AuthContext';
import type { Listing } from '../types';

export const Favorites = () => {
  const { token } = useAuth();
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    setLoading(true);
    setError('');
    getMyFavorites(token)
      .then(data => {
        if (!cancelled) setListings(Array.isArray(data) ? data : []);
      })
      .catch(loadError => {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : 'Не удалось загрузить избранное.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <div className="container">
      <div className="results-head">
        <div>
          <span className="eyebrow">Избранное</span>
          <h2 style={{ marginTop: '0.35rem' }}>Сохранённые варианты</h2>
          <p className="results-count">
            {loading ? 'Загружаем…' : `${listings.length} в списке`}
          </p>
        </div>
      </div>

      {error ? (
        <div className="form-alert" role="alert">{error}</div>
      ) : loading ? (
        <div className="card-grid">
          {Array.from({ length: 3 }, (_, index) => <ListingSkeleton key={index} />)}
        </div>
      ) : listings.length === 0 ? (
        <EmptyState
          icon="♡"
          title="Пока пусто"
          text="Сохраняйте понравившиеся варианты, чтобы не потерять их."
          actionLabel="Найти жильё"
          actionTo="/"
        />
      ) : (
        <div className="card-grid">
          {listings.map(listing => <ListingCard key={listing.id} listing={listing} />)}
        </div>
      )}
    </div>
  );
};
