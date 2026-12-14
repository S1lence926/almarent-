export const TILE_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

/**
 * OSM-тайлы без API-ключа. Тёмная тема получается CSS-фильтром
 * на tile pane (см. index.css), поэтому подложка не зависит от платных сервисов.
 */
export const tileUrl = (): string => 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
