import { MapContainer, Marker, TileLayer } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { TILE_ATTRIBUTION, tileUrl } from '../constants/map';

interface Props {
  lat: number;
  lng: number;
  title?: string;
}

const homeIcon = L.divIcon({
  className: 'ar-pin',
  html: '<span class="price-pin">AlmaRent</span>',
  iconSize: [82, 26],
  iconAnchor: [41, 13],
});

export const ListingMap = ({ lat, lng, title }: Props) => {
  return (
    <div>
      <div style={{ height: 240, borderRadius: 'var(--radius-md)', overflow: 'hidden', border: '1px solid var(--line)' }}>
        <MapContainer
          center={[lat, lng]}
          zoom={15}
          scrollWheelZoom={false}
          style={{ width: '100%', height: '100%' }}
        >
          <TileLayer url={tileUrl()} attribution={TILE_ATTRIBUTION} />
          <Marker position={[lat, lng]} icon={homeIcon} title={title} />
        </MapContainer>
      </div>
      <a
        className="hint"
        style={{ display: 'inline-block', marginTop: '0.45rem', color: 'var(--brand)' }}
        href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=16/${lat}/${lng}`}
        target="_blank"
        rel="noopener noreferrer"
      >
        Открыть в OpenStreetMap →
      </a>
    </div>
  );
};
