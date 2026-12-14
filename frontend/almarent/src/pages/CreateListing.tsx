import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createListing } from '../api/listings';
import type { ListingPayload } from '../api/listings';
import { attachPhotoToListing } from '../api/upload';
import { useAuth } from '../context/AuthContext';
import { useCity } from '../context/CityContext';
import { CITIES, getCityDistricts } from '../constants/cities';
import { PhotoUploader } from '../components/PhotoUploader';
import { MapPicker } from '../components/MapPicker';
import { formatPrice } from '../utils/format';

const DESCRIPTION_MIN = 30;

interface FormState {
  title: string;
  description: string;
  price: string;
  district: string;
  address: string;
  rooms: string;
  floor: string;
  has_furniture: boolean;
  has_wifi: boolean;
  has_washer: boolean;
}

type FormErrors = Partial<Record<keyof FormState, string>>;

const validateField = (key: keyof FormState, value: string): string => {
  switch (key) {
    case 'title':
      if (!value.trim()) return 'Укажите заголовок';
      if (value.trim().length < 5) return 'Минимум 5 символов';
      return '';
    case 'description':
      if (!value.trim()) return 'Опишите жильё';
      if (value.trim().length < DESCRIPTION_MIN) return `Минимум ${DESCRIPTION_MIN} символов`;
      return '';
    case 'price':
      if (!value.trim()) return 'Укажите цену';
      if (!(Number(value) > 0)) return 'Цена должна быть больше 0';
      return '';
    case 'district':
      if (!value.trim()) return 'Выберите район';
      return '';
    case 'address':
      if (!value.trim()) return 'Введите адрес';
      if (value.trim().length < 5) return 'Уточните адрес: улица и номер дома';
      return '';
    case 'rooms':
      if (!value.trim()) return 'Укажите количество комнат';
      if (!(Number(value) >= 1 && Number(value) <= 20)) return 'От 1 до 20 комнат';
      return '';
    case 'floor':
      if (value.trim() === '') return '';
      if (!(Number(value) >= 0 && Number(value) <= 200)) return 'Этаж от 0 до 200';
      return '';
    default:
      return '';
  }
};

export const CreateListing = () => {
  const { token } = useAuth();
  const { city, setCity } = useCity();
  const navigate = useNavigate();

  const districts = useMemo(() => getCityDistricts(city.name), [city.name]);

  const [form, setForm] = useState<FormState>({
    title: '',
    description: '',
    price: '',
    district: districts[0] ?? '',
    address: '',
    rooms: '1',
    floor: '',
    has_furniture: false,
    has_wifi: false,
    has_washer: false,
  });
  const [photos, setPhotos] = useState<string[]>([]);
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [showMap, setShowMap] = useState(false);

  const setField = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm(current => ({ ...current, [key]: value }));
    setErrors(current => ({ ...current, [key]: '' }));
  };

  const handleCityChange = (name: string) => {
    setCity(name);
    const nextDistricts = getCityDistricts(name);
    setForm(current => ({ ...current, district: nextDistricts[0] ?? '' }));
    setCoords(null);
  };

  const validateAll = (): FormErrors => {
    const next: FormErrors = {};
    (Object.keys(form) as (keyof FormState)[]).forEach(key => {
      if (typeof form[key] !== 'string') return;
      const message = validateField(key, String(form[key]));
      if (message) next[key] = message;
    });
    return next;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!token || submitting) return;
    setSubmitError('');

    const nextErrors = validateAll();
    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) return;

    const payload: ListingPayload = {
      title: form.title.trim(),
      description: form.description.trim(),
      price: Number(form.price),
      city: city.name,
      district: form.district,
      address: form.address.trim(),
      rooms: Number(form.rooms),
      floor: form.floor.trim() === '' ? undefined : Number(form.floor),
      has_furniture: form.has_furniture,
      has_wifi: form.has_wifi,
      has_washer: form.has_washer,
      latitude: coords?.lat,
      longitude: coords?.lng,
    };

    setSubmitting(true);
    try {
      const listing = await createListing(payload, token);
      for (let index = 0; index < photos.length; index += 1) {
        await attachPhotoToListing(listing.id, photos[index], index === 0, token);
      }
      navigate(`/listings/${listing.id}`);
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Не удалось создать объявление. Попробуйте ещё раз.');
    } finally {
      setSubmitting(false);
    }
  };

  const errorCount = Object.values(errors).filter(Boolean).length;
  const descriptionLength = form.description.trim().length;

  const fieldError = (key: keyof FormState) =>
    errors[key] ? <span className="field-error" role="alert">{errors[key]}</span> : null;

  return (
    <div className="container" style={{ maxWidth: 760 }}>
      <header className="section-head" style={{ marginBottom: '1.5rem' }}>
        <div>
          <span className="eyebrow">Новое объявление</span>
          <h1 style={{ fontSize: 'clamp(1.7rem, 3vw, 2.3rem)', marginTop: '0.4rem' }}>Разместите жильё</h1>
          <p className="hint" style={{ marginTop: '0.35rem' }}>
            Координаты определит сервер по адресу — если не выбрать точку на карте вручную.
          </p>
        </div>
      </header>

      {errorCount > 0 && (
        <div className="form-alert" role="alert" style={{ marginBottom: '1rem' }}>
          Исправьте {errorCount} {errorCount === 1 ? 'поле' : errorCount < 5 ? 'поля' : 'полей'} и отправьте форму снова.
        </div>
      )}
      {submitError && <div className="form-alert" role="alert" style={{ marginBottom: '1rem' }}>{submitError}</div>}

      <form onSubmit={handleSubmit} noValidate>
        <div className="panel" style={{ padding: '1.4rem', marginBottom: '1.2rem' }}>
          <div className="stack">
            <label className="field">
              <span className="label">Заголовок *</span>
              <input
                className="input"
                placeholder="2-комн. квартира в центре"
                value={form.title}
                aria-invalid={Boolean(errors.title)}
                onChange={event => setField('title', event.target.value)}
                onBlur={() => setErrors(current => ({ ...current, title: validateField('title', form.title) }))}
              />
              {fieldError('title')}
            </label>

            <label className="field">
              <span className="label">Описание *</span>
              <textarea
                className="textarea"
                placeholder="Расскажите о жилье: состояние, удобства, что рядом…"
                value={form.description}
                aria-invalid={Boolean(errors.description)}
                onChange={event => setField('description', event.target.value)}
                onBlur={() => setErrors(current => ({ ...current, description: validateField('description', form.description) }))}
              />
              <span className={`field-counter${descriptionLength > 0 && descriptionLength < DESCRIPTION_MIN ? ' field-counter--error' : ''}`}>
                {descriptionLength}/{DESCRIPTION_MIN}+ символов
              </span>
              {fieldError('description')}
            </label>
          </div>
        </div>

        <div className="panel" style={{ padding: '1.4rem', marginBottom: '1.2rem' }}>
          <div className="form-grid">
            <label className="field">
              <span className="label">Город *</span>
              <select className="select" value={city.name} onChange={event => handleCityChange(event.target.value)}>
                {CITIES.map(item => <option key={item.name} value={item.name}>{item.name}</option>)}
              </select>
            </label>

            <label className="field">
              <span className="label">Район *</span>
              <select
                className="select"
                value={form.district}
                aria-invalid={Boolean(errors.district)}
                onChange={event => setField('district', event.target.value)}
              >
                {districts.map(district => <option key={district} value={district}>{district}</option>)}
              </select>
              {fieldError('district')}
            </label>

            <label className="field">
              <span className="label">Адрес *</span>
              <input
                className="input"
                placeholder="ул. Абая, 1"
                value={form.address}
                aria-invalid={Boolean(errors.address)}
                onChange={event => setField('address', event.target.value)}
                onBlur={() => setErrors(current => ({ ...current, address: validateField('address', form.address) }))}
              />
              {fieldError('address')}
            </label>

            <label className="field">
              <span className="label">Цена, ₸ в месяц *</span>
              <input
                className="input"
                type="number"
                min={0}
                placeholder="180000"
                value={form.price}
                aria-invalid={Boolean(errors.price)}
                onChange={event => setField('price', event.target.value)}
                onBlur={() => setErrors(current => ({ ...current, price: validateField('price', form.price) }))}
              />
              {form.price && Number(form.price) > 0 && !errors.price && (
                <span className="hint">{formatPrice(Number(form.price))} · залог {formatPrice(Number(form.price) * 0.2)}</span>
              )}
              {fieldError('price')}
            </label>

            <label className="field">
              <span className="label">Комнат *</span>
              <input
                className="input"
                type="number"
                min={1}
                max={20}
                value={form.rooms}
                aria-invalid={Boolean(errors.rooms)}
                onChange={event => setField('rooms', event.target.value)}
                onBlur={() => setErrors(current => ({ ...current, rooms: validateField('rooms', form.rooms) }))}
              />
              {fieldError('rooms')}
            </label>

            <label className="field">
              <span className="label">Этаж</span>
              <input
                className="input"
                type="number"
                min={0}
                max={200}
                placeholder="3"
                value={form.floor}
                aria-invalid={Boolean(errors.floor)}
                onChange={event => setField('floor', event.target.value)}
                onBlur={() => setErrors(current => ({ ...current, floor: validateField('floor', form.floor) }))}
              />
              {fieldError('floor')}
            </label>
          </div>
        </div>

        <div className="panel" style={{ padding: '1.4rem', marginBottom: '1.2rem' }}>
          <span className="label" style={{ display: 'block', marginBottom: '0.6rem' }}>Удобства</span>
          <div className="row wrap" style={{ gap: '1.2rem' }}>
            <label className="checkbox-row">
              <input type="checkbox" checked={form.has_furniture} onChange={event => setField('has_furniture', event.target.checked)} />
              Мебель
            </label>
            <label className="checkbox-row">
              <input type="checkbox" checked={form.has_wifi} onChange={event => setField('has_wifi', event.target.checked)} />
              Wi-Fi
            </label>
            <label className="checkbox-row">
              <input type="checkbox" checked={form.has_washer} onChange={event => setField('has_washer', event.target.checked)} />
              Бытовая техника
            </label>
          </div>
        </div>

        <div className="panel" style={{ padding: '1.4rem', marginBottom: '1.2rem' }}>
          <PhotoUploader photos={photos} onChange={setPhotos} />
        </div>

        <div className="panel" style={{ padding: '1.4rem', marginBottom: '1.2rem' }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowMap(value => !value)}>
            {showMap ? 'Скрыть карту' : 'Выбрать точку на карте'}
          </button>
          {showMap && (
            <div style={{ marginTop: '0.9rem' }}>
              <MapPicker city={city} lat={coords?.lat} lng={coords?.lng} onChange={(lat, lng) => setCoords({ lat, lng })} />
            </div>
          )}
        </div>

        <div className="row wrap" style={{ justifyContent: 'space-between' }}>
          <button type="button" className="btn btn-ghost" onClick={() => navigate(-1)}>Отмена</button>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? <><span className="spinner" /> Публикуем…</> : 'Опубликовать объявление'}
          </button>
        </div>
      </form>
    </div>
  );
};
