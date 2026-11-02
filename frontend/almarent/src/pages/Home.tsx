import { useEffect, useState } from 'react';
import { getListings, type ListingFilters } from '../api/listings';
import type { Listing } from '../types';
import { ListingCard } from '../components/ListingCard';
import { FilterPanel } from '../components/FilterPanel';
import { ListingSkeleton } from '../components/ListingSkeleton';
import { EmptyState } from '../components/EmptyState';

export const Home = () => {
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasFilters, setHasFilters] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);

  const fetchListings = async (filters: ListingFilters = {}) => {
    setLoading(true);
    setHasFilters(Object.values(filters).some(v => v !== '' && v !== undefined && v !== 0));
    const data = await getListings(filters);
    setListings(data || []);
    setLoading(false);
  };

  useEffect(() => { fetchListings(); }, []);

  const resetFilters = () => {
    setResetSignal(s => s + 1); // FilterPanel сбросит свои поля
    fetchListings({});          // и запросим список без фильтров
  };

  return (
    <div className="container">
      <div style={{ marginBottom: '2.5rem' }}>
        <p style={{ color: 'var(--terracotta)', fontWeight: 600, fontSize: '0.85rem', letterSpacing: '0.04em', marginBottom: '0.5rem' }}>
          АЛМАТЫ
        </p>
        <h1 style={{ fontSize: '2.6rem', lineHeight: 1.1, maxWidth: '600px' }}>
          Найдите дом, который чувствуется своим
        </h1>
      </div>

      <FilterPanel onChange={fetchListings} resetSignal={resetSignal} />

      {loading ? (
        /* Состояние загрузки: скелетоны вместо текста */
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(280px, 100%), 1fr))', gap: '1.5rem' }}>
          {[1, 2, 3, 4].map(i => <ListingSkeleton key={i} />)}
        </div>
      ) : listings.length === 0 ? (
        /* Пустые состояния: разный текст для «нет объявлений» и «фильтры ничего не дали» */
        hasFilters ? (
          <EmptyState
            icon="🔍"
            title="Ничего не найдено"
            text="Попробуйте изменить район, цену или количество комнат."
            actionLabel="Сбросить фильтры"
            onAction={resetFilters}
          />
        ) : (
          <EmptyState
            icon="🏠"
            title="Объявлений пока нет"
            text="Станьте первым, кто разместит жильё в Алматы."
            actionLabel="Разместить объявление"
            actionTo="/listings/create"
          />
        )
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(280px, 100%), 1fr))', gap: '1.5rem' }}>
          {listings.map(l => <ListingCard key={l.id} listing={l} />)}
        </div>
      )}
    </div>
  );
};