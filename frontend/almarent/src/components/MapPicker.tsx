import { useEffect, useState } from 'react';
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { City } from '../constants/cities';
import { TILE_ATTRIBUTION, tileUrl } from '../constants/map';

interface Props {
  city: City;
  lat?: number;
  lng?: number;
  onChange: (lat: number, lng: number) => void;
}

const pickIcon = L.divIcon({
  className: 'ar-pin',
  html: '<span class="price-pin">Точка</span>',
  iconSize: [64, 26],
  iconAnchor: [32, 13],
});

const ClickHandler = ({ onPick }: { onPick: (lat: number, lng: number) => void }) => {
  useMapEvents({
    click(event) {
      onPick(event.latlng.lat, event.latlng.lng);
    },
  });
  return null;
};

const Recenter = ({ position }: { position: [number, number] | null }) => {
  const map = useMap();
  useEffect(() => {
    if (position) map.setView(position, Math.max(map.getZoom(), 14));
  }, [map, position]);
  return null;
};

export const MapPicker = ({ city, lat, lng, onChange }: Props) => {
  const [position, setPosition] = useState<[number, number] | null>(
    lat !== undefined && lng !== undefined ? [lat, lng] : null,
  );

  useEffect(() => {
    if (lat !== undefined && lng !== undefined) setPosition([lat, lng]);
  }, [lat, lng]);

  const handlePick = (nextLat: number, nextLng: number) => {
    setPosition([nextLat, nextLng]);
    onChange(nextLat, nextLng);
  };

  return (
    <div>
      <span className="label" style={{ display: 'block', marginBottom: '0.4rem' }}>
        Точка на карте
      </span>
      <p className="hint" style={{ marginBottom: '0.5rem' }}>
        Кликните по карте, чтобы уточнить расположение. Если не выбирать — координаты определит сервер по адресу.
      </p>
      <div style={{ height: 260, borderRadius: 'var(--radius-md)', overflow: 'hidden', border: '1px solid var(--line)' }}>
        <MapContainer
          key={city.name}
          center={[city.lat, city.lng]}
          zoom={12}
          scrollWheelZoom
          style={{ width: '100%', height: '100%' }}
        >
          <TileLayer url={tileUrl()} attribution={TILE_ATTRIBUTION} />
          <ClickHandler onPick={handlePick} />
          <Recenter position={position} />
          {position && <Marker position={position} icon={pickIcon} />}
        </MapContainer>
      </div>
      {position ? (
        <p className="hint" style={{ marginTop: '0.4rem' }}>
          Координаты: {position[0].toFixed(5)}, {position[1].toFixed(5)}
        </p>
      ) : (
        <p className="hint" style={{ marginTop: '0.4rem' }}>Точка пока не выбрана.</p>
      )}
    </div>
  );
};
