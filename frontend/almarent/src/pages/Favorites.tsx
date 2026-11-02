import { useEffect, useState } from 'react';
import type { Listing } from '../types';
import { ListingCard } from '../components/ListingCard';
import { getMyFavorites } from '../api/favorites';
import { useAuth } from '../context/AuthContext';
import { EmptyState } from '../components/EmptyState';

export const Favorites = () => {
  const { token } = useAuth();
  const [listings, setListings] = useState<Listing[]>([]);

  useEffect(() => {
    if (token) getMyFavorites(token).then(setListings);
  }, [token]);

  return (
    <div className="container">
      <h2 style={{ marginBottom: '1.5rem' }}>Избранное</h2>
      {listings.length === 0 ? (
        /* Идея 3: пустое состояние с возвратом в сценарий поиска */
        <EmptyState
          icon="♡"
          title="Пока пусто"
          text="Сохраняйте понравившиеся варианты, чтобы не потерять их."
          actionLabel="Найти жильё"
          actionTo="/"
        />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(280px, 100%), 1fr))', gap: '1.5rem' }}>
          {listings.map(l => <ListingCard key={l.id} listing={l} />)}
        </div>
      )}
    </div>
  );
};