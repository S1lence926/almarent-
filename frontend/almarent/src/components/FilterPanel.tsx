import type { ListingFilters } from '../api/listings';
import { CITIES, getCityDistricts } from '../constants/cities';
import { useCity } from '../context/CityContext';

interface Props {
  filters: ListingFilters;
  onChange: (filters: ListingFilters) => void;
}

const numberOrUndefined = (value: string): number | undefined => {
  if (value.trim() === '') return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
};

export const FilterPanel = ({ filters, onChange }: Props) => {
  const { cityName, setCity } = useCity();
  const districts = getCityDistricts(cityName);

  const update = <K extends keyof ListingFilters>(key: K, value: ListingFilters[K]) => {
    onChange({ ...filters, [key]: value });
  };

  const handleCity = (name: string) => {
    setCity(name);
    onChange({ ...filters, district: undefined });
  };

  return (
    <div className="filter-bar" role="search" aria-label="Фильтры объявлений">
      <label className="field">
        <span className="label">Город</span>
        <select className="select" value={cityName} onChange={event => handleCity(event.target.value)}>
          {CITIES.map(city => (
            <option key={city.name} value={city.name}>{city.name}</option>
          ))}
        </select>
      </label>

      <label className="field">
        <span className="label">Район</span>
        <select
          className="select"
          value={filters.district ?? ''}
          onChange={event => update('district', event.target.value || undefined)}
        >
          <option value="">Все районы</option>
          {districts.map(district => (
            <option key={district} value={district}>{district}</option>
          ))}
        </select>
      </label>

      <label className="field">
        <span className="label">Цена от, ₸</span>
        <input
          className="input"
          type="number"
          min={0}
          placeholder="100 000"
          value={filters.price_min ?? ''}
          onChange={event => update('price_min', numberOrUndefined(event.target.value))}
        />
      </label>

      <label className="field">
        <span className="label">Цена до, ₸</span>
        <input
          className="input"
          type="number"
          min={0}
          placeholder="500 000"
          value={filters.price_max ?? ''}
          onChange={event => update('price_max', numberOrUndefined(event.target.value))}
        />
      </label>

      <label className="field">
        <span className="label">Комнат</span>
        <select
          className="select"
          value={filters.rooms ?? ''}
          onChange={event => update('rooms', event.target.value ? Number(event.target.value) : undefined)}
        >
          <option value="">Любое</option>
          {[1, 2, 3, 4, 5].map(count => (
            <option key={count} value={count}>{count}</option>
          ))}
        </select>
      </label>

      <label className="field">
        <span className="label">Сортировка</span>
        <select
          className="select"
          value={filters.sort ?? 'newest'}
          onChange={event => update('sort', event.target.value)}
        >
          <option value="newest">Сначала новые</option>
          <option value="price_asc">Цена: по возрастанию</option>
          <option value="price_desc">Цена: по убыванию</option>
        </select>
      </label>
    </div>
  );
};
