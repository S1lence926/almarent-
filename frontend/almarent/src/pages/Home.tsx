import { useEffect, useState } from 'react';
import { getListings } from '../api/listings';
import type { ListingFilters } from '../api/listings';
import { CITIES, FEATURED_CITIES, cityIn } from '../constants/cities';
import { useCity } from '../context/CityContext';
import type { Listing } from '../types';
import { ListingCard } from '../components/ListingCard';
import { FilterPanel } from '../components/FilterPanel';
import { ListingSkeleton } from '../components/ListingSkeleton';
import { EmptyState } from '../components/EmptyState';
import { formatPrice, plural } from '../utils/format';

const DEFAULT_FILTERS: ListingFilters = { sort: 'newest' };

export const Home = () => {
  const { cityName, setCity } = useCity();
  const [listings, setListings] = useState<Listing[]>([]);
  const [filters, setFilters] = useState<ListingFilters>(DEFAULT_FILTERS);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    // Район относится к конкретному городу — при смене города сбрасываем его.
    setFilters(current => (current.district ? { ...current, district: undefined } : current));
  }, [cityName]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');

    getListings({ ...filters, city: cityName })
      .then(data => {
        if (!cancelled) setListings(Array.isArray(data) ? data : []);
      })
      .catch(loadError => {
        if (!cancelled) {
          setListings([]);
          setError(loadError instanceof Error ? loadError.message : 'Не удалось загрузить объявления.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [cityName, filters, reloadKey]);

  const hasFilters = Boolean(
    filters.district || filters.q || filters.price_min || filters.price_max || filters.rooms ||
    (filters.sort && filters.sort !== 'newest'),
  );

  const resetFilters = () => {
    setFilters(DEFAULT_FILTERS);
    setQuery('');
  };

  const handleSearch = (event: React.FormEvent) => {
    event.preventDefault();
    setFilters(current => ({ ...current, q: query.trim() || undefined }));
  };

  const cheapest = listings.length > 0 ? Math.min(...listings.map(listing => listing.price)) : null;

  return (
    <div className="page">
      <section className="hero">
        <div className="hero-inner">
          <div className="hero-copy">
            <span className="eyebrow">Аренда жилья в Казахстане</span>
            <h1 className="hero-title">
              Дом, в который хочется<br /><em>возвращаться</em>
            </h1>
            <p className="hero-sub">
              Проверенные объявления в {cityIn(cityName)} и других городах. Прозрачная цена,
              залог 20% и безопасная сделка с цифровым фото-актом.
            </p>

            <form className="hero-search" onSubmit={handleSearch} role="search">
              <div className="hero-search-field">
                <input
                  value={query}
                  onChange={event => setQuery(event.target.value)}
                  placeholder="Район, улица или часть названия…"
                  aria-label="Поиск объявлений"
                />
              </div>
              <button type="submit" className="btn btn-primary">Найти жильё</button>
            </form>

            <div className="city-chips" aria-label="Быстрый выбор города">
              {FEATURED_CITIES.map(name => (
                <button
                  key={name}
                  type="button"
                  className={`chip${cityName === name ? ' is-active' : ''}`}
                  onClick={() => setCity(name)}
                >
                  {name}
                </button>
              ))}
            </div>

            <div className="hero-stats">
              <div className="hero-stat">
                <strong>{CITIES.length}</strong>
                <span>городов Казахстана</span>
              </div>
              <div className="hero-stat">
                <strong>20%</strong>
                <span>залог от суммы</span>
              </div>
              <div className="hero-stat">
                <strong>{loading ? '…' : listings.length}</strong>
                <span>{plural(listings.length, 'вариант', 'варианта', 'вариантов')} в городе</span>
              </div>
            </div>
          </div>

          <aside className="hero-art" aria-label="Безопасная сделка AlmaRent">
            <div className="hero-art-top">
              <span className="hero-art-badge">TRUST &amp; STAY</span>
              <span style={{ fontSize: '1.4rem' }}>✓</span>
            </div>
            <div>
              <h3>Бронь, залог и фото-акты в одном месте</h3>
              <p>Сделка защищена: даты проверяются на сервере, а залог возвращается автоматически.</p>
              <div className="hero-art-list">
                <div className="hero-art-item"><i>1</i>Забронируйте даты — пересечения исключены</div>
                <div className="hero-art-item"><i>2</i>Внесите залог 20% и заселитесь</div>
                <div className="hero-art-item"><i>3</i>Сравните фото «до / после» и верните залог</div>
              </div>
            </div>
          </aside>
        </div>
      </section>

      <div className="container">
        <div className="results-head">
          <div>
            <h2>Жильё в {cityIn(cityName)}</h2>
            <p className="results-count">
              {loading
                ? 'Подбираем варианты…'
                : `${listings.length} ${plural(listings.length, 'объявление', 'объявления', 'объявлений')}${cheapest !== null ? ` · от ${formatPrice(cheapest)}` : ''}`}
            </p>
          </div>
          {hasFilters && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={resetFilters}>
              Сбросить фильтры
            </button>
          )}
        </div>

        <FilterPanel filters={filters} onChange={setFilters} />

        {error ? (
          <div className="form-alert" role="alert">
            <span>{error}</span>
            <button type="button" className="btn btn-sm btn-secondary" onClick={() => setReloadKey(key => key + 1)}>
              Повторить
            </button>
          </div>
        ) : loading ? (
          <div className="card-grid">
            {Array.from({ length: 6 }, (_, index) => <ListingSkeleton key={index} />)}
          </div>
        ) : listings.length === 0 ? (
          hasFilters ? (
            <EmptyState
              icon="⌕"
              title="Ничего не найдено"
              text="Попробуйте изменить район, цену или количество комнат — или сбросьте фильтры."
              actionLabel="Сбросить фильтры"
              onAction={resetFilters}
            />
          ) : (
            <EmptyState
              icon="🏠"
              title={`В ${cityIn(cityName)} пока нет объявлений`}
              text="Станьте первым, кто разместит жильё в этом городе, или выберите другой город в шапке."
              actionLabel="Разместить объявление"
              actionTo="/listings/create"
            />
          )
        ) : (
          <div className="card-grid">
            {listings.map(listing => <ListingCard key={listing.id} listing={listing} />)}
          </div>
        )}

        <section className="section">
          <div className="section-head">
            <div>
              <h2>Что входит в безопасную сделку</h2>
              <p>Три шага, которые защищают и арендатора, и арендодателя.</p>
            </div>
          </div>
          <div className="card-grid">
            <article className="panel" style={{ padding: '1.4rem' }}>
              <span className="tag">01</span>
              <h3 style={{ margin: '0.8rem 0 0.5rem', fontSize: '1.1rem' }}>Проверенные даты</h3>
              <p className="muted" style={{ fontSize: '0.86rem', lineHeight: 1.6 }}>
                Сервер блокирует пересекающиеся брони и не даёт забронировать прошедшие даты.
              </p>
            </article>
            <article className="panel" style={{ padding: '1.4rem' }}>
              <span className="tag tag--gold">02</span>
              <h3 style={{ margin: '0.8rem 0 0.5rem', fontSize: '1.1rem' }}>Залог 20%</h3>
              <p className="muted" style={{ fontSize: '0.86rem', lineHeight: 1.6 }}>
                Сумма и залог рассчитываются на сервере по цене объявления — без скрытых доплат.
              </p>
            </article>
            <article className="panel" style={{ padding: '1.4rem' }}>
              <span className="tag" style={{ background: 'var(--gold-soft)', color: 'var(--gold)' }}>03</span>
              <h3 style={{ margin: '0.8rem 0 0.5rem', fontSize: '1.1rem' }}>Фото-акт и спор</h3>
              <p className="muted" style={{ fontSize: '0.86rem', lineHeight: 1.6 }}>
                Зафиксируйте состояние квартиры при заселении и выезде. Спор решает модератор.
              </p>
            </article>
          </div>
        </section>

        <section className="section">
          <div className="section-head">
            <div>
              <h2>Другие города</h2>
              <p>Выберите город — каталог и карта обновятся автоматически.</p>
            </div>
          </div>
          <div className="city-chips">
            {CITIES.map(city => (
              <button
                key={city.name}
                type="button"
                className={`chip${cityName === city.name ? ' is-active' : ''}`}
                onClick={() => setCity(city.name)}
              >
                {city.name}
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
