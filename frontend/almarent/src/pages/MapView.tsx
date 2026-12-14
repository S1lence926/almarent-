import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapContainer, Marker, Popup, TileLayer } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { getMapListings } from '../api/listings';
import { getCityDistricts } from '../constants/cities';
import { TILE_ATTRIBUTION, tileUrl } from '../constants/map';
import { useCity } from '../context/CityContext';
import type { Listing } from '../types';
import { formatPrice, roomsLabel } from '../utils/format';

const pinIcon = (price: number) =>
  L.divIcon({
    className: 'ar-pin',
    html: `<span class="price-pin">${Math.round(price / 1000)} тыс ₸</span>`,
    iconSize: [76, 26],
    iconAnchor: [38, 13],
  });

export const MapView = () => {
  const { city, cityName } = useCity();
  const navigate = useNavigate();

  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [district, setDistrict] = useState('');
  const [priceMax, setPriceMax] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    setDistrict('');

    getMapListings(cityName)
      .then(data => {
        if (!cancelled) setListings(Array.isArray(data) ? data : []);
      })
      .catch(loadError => {
        if (!cancelled) {
          setListings([]);
          setError(loadError instanceof Error ? loadError.message : 'Не удалось загрузить объявления на карте.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [cityName]);

  const districts = getCityDistricts(cityName);

  const filtered = useMemo(() => {
    const max = Number(priceMax);
    return listings.filter(listing => {
      if (typeof listing.latitude !== 'number' || typeof listing.longitude !== 'number') return false;
      if (district && listing.district !== district) return false;
      if (priceMax && Number.isFinite(max) && max > 0 && listing.price > max) return false;
      return true;
    });
  }, [listings, district, priceMax]);

  return (
    <div className="map-page">
      <div className="map-toolbar">
        <span className="map-toolbar-title">Карта · {cityName}</span>
        <label className="field">
          <span className="sr-only">Район</span>
          <select className="select" value={district} onChange={event => setDistrict(event.target.value)}>
            <option value="">Все районы</option>
            {districts.map(item => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="sr-only">Цена до</span>
          <input
            className="input"
            type="number"
            min={0}
            placeholder="Цена до, ₸"
            value={priceMax}
            onChange={event => setPriceMax(event.target.value)}
          />
        </label>
        <span className="map-count">
          {loading ? 'Загрузка…' : `${filtered.length} на карте`}
        </span>
      </div>

      <div className="map-canvas">
        {error && <div className="map-empty" role="alert">{error}</div>}
        {!error && !loading && filtered.length === 0 && (
          <div className="map-empty">В этом городе пока нет объявлений с координатами.</div>
        )}
        <MapContainer
          key={cityName}
          center={[city.lat, city.lng]}
          zoom={12}
          scrollWheelZoom
          style={{ width: '100%', height: '100%' }}
        >
          <TileLayer url={tileUrl()} attribution={TILE_ATTRIBUTION} />
          {filtered.map(listing => (
            <Marker
              key={listing.id}
              position={[listing.latitude as number, listing.longitude as number]}
              icon={pinIcon(listing.price)}
            >
              <Popup>
                <div className="popup-card">
                  {listing.photos[0] && <img src={listing.photos[0]} alt={listing.title} />}
                  <h3>{listing.title}</h3>
                  <div className="popup-price">{formatPrice(listing.price)}/мес</div>
                  <div className="popup-meta">
                    {roomsLabel(listing.rooms)} · {listing.district}
                  </div>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate(`/listings/${listing.id}`)}>
                    Подробнее
                  </button>
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>
    </div>
  );
};
