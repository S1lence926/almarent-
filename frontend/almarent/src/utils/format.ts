const DAY_MS = 24 * 60 * 60 * 1000;

const priceFormatter = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });

/** Цена в тенге: 280 000 ₸ */
export const formatPrice = (value: number): string =>
  `${priceFormatter.format(Math.round(value))} ₸`;

/** Стоимость без символа валюты — для подписей и input. */
export const formatNumber = (value: number): string => priceFormatter.format(Math.round(value));

/** Дата из ISO/Date в формате ДД.ММ.ГГГГ. */
export const formatDate = (value: string | Date): string => {
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' });
};

export const formatDateLong = (value: string | Date): string => {
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
};

export const formatDateTime = (value: string): string => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
};

/** Сегодняшняя дата в локальной зоне в формате YYYY-MM-DD. */
export const todayISO = (): string => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

/** Разбирает YYYY-MM-DD в UTC-полночь, чтобы не зависеть от часового пояса. */
const isoToUtc = (value: string): number => {
  const [year, month, day] = value.split('-').map(Number);
  return Date.UTC(year, (month ?? 1) - 1, day ?? 1);
};

/** Количество суток между датами (date_to не входит в проживание). */
export const nightsBetween = (from: string, to: string): number => {
  if (!from || !to) return 0;
  const diff = isoToUtc(to) - isoToUtc(from);
  return Number.isFinite(diff) ? Math.max(0, Math.round(diff / DAY_MS)) : 0;
};

/** Ориентировочная стоимость: цена за 30 дней, залог 20%. */
export const quote = (pricePerMonth: number, nights: number): { total: number; deposit: number } => {
  if (pricePerMonth <= 0 || nights <= 0) return { total: 0, deposit: 0 };
  const total = Math.round((pricePerMonth / 30) * nights);
  return { total, deposit: Math.round(total * 0.2) };
};

/** Пересекаются ли два периода [from, to). */
export const rangesOverlap = (aFrom: string, aTo: string, bFrom: string, bTo: string): boolean => {
  if (!aFrom || !aTo || !bFrom || !bTo) return false;
  return isoToUtc(aFrom) < isoToUtc(bTo) && isoToUtc(bFrom) < isoToUtc(aTo);
};

export const plural = (count: number, one: string, few: string, many: string): string => {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
};

export const roomsLabel = (rooms: number): string => `${rooms}-комн.`;

export const statusLabel: Record<string, string> = {
  pending: 'Ожидает подтверждения',
  held: 'Оплата заблокирована',
  active: 'Проживание',
  checked_out: 'Выезд оформлен',
  completed: 'Завершено',
  cancelled: 'Отменено',
  disputed: 'Спор по залогу',
};

export const roleLabel: Record<string, string> = {
  tenant: 'Арендатор',
  landlord: 'Арендодатель',
  moderator: 'Модератор',
};

export const amenityLabel: Record<'furniture' | 'wifi' | 'washer', string> = {
  furniture: 'Мебель',
  wifi: 'Wi-Fi',
  washer: 'Бытовая техника',
};
