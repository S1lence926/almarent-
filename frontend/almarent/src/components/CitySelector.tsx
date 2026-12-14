import { CITIES } from '../constants/cities';
import { useCity } from '../context/CityContext';

export const CitySelector = () => {
  const { cityName, setCity } = useCity();

  return (
    <label className="city-select">
      <span className="sr-only">Город</span>
      <select value={cityName} onChange={event => setCity(event.target.value)}>
        {CITIES.map(city => (
          <option key={city.name} value={city.name}>
            {city.name}
          </option>
        ))}
      </select>
    </label>
  );
};
