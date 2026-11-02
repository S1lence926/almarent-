import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createListing } from '../api/listings';
import { attachPhotoToListing } from '../api/upload';
import { useAuth } from '../context/AuthContext';
import { PhotoUploader } from '../components/PhotoUploader';
import { MapPicker } from '../components/MapPicker';

const DISTRICTS = ['Есіл', 'Алматы', 'Бостандық', 'Медеу', 'Наурызбай', 'Турксіб', 'Жетісу', 'Алатау'];
const DESCRIPTION_MIN = 30;

const geocodeAddress = async (address: string) => {
  const query = encodeURIComponent(`Алматы, ${address}, Казахстан`);
  const url = `https://nominatim.openstreetmap.org/search?q=${query}&format=json&limit=1&countrycodes=kz`;
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'AlmaRent/1.0 (almarent@gmail.com)' },
    });
    if (!res.ok) return null;
    const data = await res.json();
    console.log('Geocode result:', data);
    if (!data[0]) return null;
    return { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) };
  } catch (e) {
    console.error('Geocode error:', e);
    return null;
  }
};

type FormState = {
  title: string; description: string; price: string; district: string;
  address: string; rooms: string; floor: string;
  has_furniture: boolean; has_wifi: boolean; has_washer: boolean;
};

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
    case 'price': {
      if (!value.trim()) return 'Укажите цену';
      if (!(Number(value) > 0)) return 'Цена должна быть больше 0';
      return '';
    }
    case 'address':
      if (!value.trim()) return 'Введите адрес';
      if (value.trim().length < 5) return 'Уточните адрес (улица и номер дома)';
      return '';
    case 'rooms':
      if (!value.trim() || !(Number(value) >= 1)) return 'Минимум 1 комната';
      return '';
    default:
      return '';
  }
};

export const CreateListing = () => {
  const { token } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState<FormState>({
    title: '', description: '', price: '', district: DISTRICTS[0],
    address: '', rooms: '1', floor: '',
    has_furniture: false, has_wifi: false, has_washer: false,
  });
  const [photos, setPhotos] = useState<string[]>([]);
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitError, setSubmitError] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [addressStatus, setAddressStatus] = useState<'idle' | 'checking' | 'valid' | 'invalid'>('idle');
  const [showMap, setShowMap] = useState(false);

  const validateAddress = async () => {
    if (!form.address.trim() || form.address.length < 5) return;
    setAddressStatus('checking');
    const result = await geocodeAddress(form.address);
    if (result) {
      setCoords(result);
      setAddressStatus('valid');
      setShowMap(true);
    } else {
      setCoords(null);
      setAddressStatus('invalid');
    }
  };

  const setField = (key: keyof FormState, value: string | boolean) => {
    setForm(f => ({ ...f, [key]: value }));
    // при вводе убираем ошибку поля — пользователь её уже видел
    setErrors(e => ({ ...e, [key]: '' }));
  };

  const validateAll = (): FormErrors => {
    const next: FormErrors = {};
    (Object.keys(form) as (keyof FormState)[]).forEach(k => {
      const msg = validateField(k, String(form[k]));
      if (msg) next[k] = msg;
    });
    return next;
  };

  const scrollToFirstError = () => {
    requestAnimationFrame(() => {
      const el = document.querySelector('[data-field].field-has-error');
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSubmitError('');

    const nextErrors = validateAll();
    setErrors(nextErrors);
    const firstError = Object.keys(nextErrors)[0];
    if (firstError) {
      scrollToFirstError();
      return;
    }

    let finalCoords = coords;
    if (!finalCoords && form.address.trim()) {
      finalCoords = await geocodeAddress(form.address);
    }

    try {
      const listing = await createListing({
        ...form,
        price: Number(form.price),
        rooms: Number(form.rooms),
        floor: Number(form.floor),
        latitude: finalCoords?.lat,
        longitude: finalCoords?.lng,
      }, token);

      for (let i = 0; i < photos.length; i++) {
        await attachPhotoToListing(listing.id, photos[i], i === 0, token);
      }
      navigate('/');
    } catch {
      setSubmitError('Не удалось создать объявление. Попробуйте ещё раз.');
    }
  };

  const fieldStyle = (key: keyof FormState): React.CSSProperties => ({
    padding: '0.75rem', borderRadius: '8px',
    border: `1px solid ${errors[key] ? 'var(--terracotta)' : 'var(--border)'}`,
    fontFamily: 'var(--font-body)', fontSize: '0.9rem',
  });

  const Field = ({ name, label, children }: { name: keyof FormState; label?: string; children: React.ReactNode }) => (
    <div
      className={`field-group ${errors[name] ? 'field-has-error' : ''}`}
      data-field={name}
    >
      {label && <span style={{ fontSize: '0.85rem', fontWeight: 500, marginBottom: '0.3rem' }}>{label}</span>}
      {children}
      {errors[name] && <span className="field-error-text" role="alert">{errors[name]}</span>}
    </div>
  );

  const errorCount = Object.values(errors).filter(Boolean).length;
  const descriptionLen = form.description.trim().length;

  return (
    <div style={{ maxWidth: '540px', margin: '3rem auto', padding: '2rem' }}>
      <h2 style={{ marginBottom: '1.5rem', fontFamily: 'var(--font-display)' }}>Новое объявление</h2>

      {/* Сводка ошибок при отправке: «Исправьте N полей» */}
      {errorCount > 0 && (
        <p className="form-summary" role="alert">
          Исправьте {errorCount} {errorCount === 1 ? 'поле' : errorCount < 5 ? 'поля' : 'полей'} и отправьте форму снова.
        </p>
      )}
      {submitError && <p style={{ color: 'var(--terracotta)', fontSize: '0.9rem' }}>{submitError}</p>}

      <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <Field name="title" label="Заголовок *">
          <input
            placeholder="2-комн. квартира в центре"
            value={form.title}
            aria-invalid={!!errors.title}
            onChange={e => setField('title', e.target.value)}
            onBlur={() => setErrors(er => ({ ...er, title: validateField('title', form.title) }))}
            style={fieldStyle('title')}
          />
        </Field>

        <Field name="description" label="Описание *">
          <textarea
            placeholder="Расскажите о жильё: состояние, удобства, рядом с метро…"
            value={form.description}
            aria-invalid={!!errors.description}
            onChange={e => setField('description', e.target.value)}
            onBlur={() => setErrors(er => ({ ...er, description: validateField('description', form.description) }))}
            style={{ ...fieldStyle('description'), minHeight: '100px' }}
          />
          <span className={`field-counter ${descriptionLen < DESCRIPTION_MIN && descriptionLen > 0 ? 'field-counter--error' : ''}`}>
            {descriptionLen}/{DESCRIPTION_MIN}+ символов
          </span>
        </Field>

        <Field name="price" label="Цена (₸/мес) *">
          <input
            type="number"
            placeholder="180000"
            value={form.price}
            aria-invalid={!!errors.price}
            onChange={e => setField('price', e.target.value)}
            onBlur={() => setErrors(er => ({ ...er, price: validateField('price', form.price) }))}
            style={fieldStyle('price')}
          />
        </Field>

        <Field name="district" label="Район *">
          <select value={form.district} onChange={e => setField('district', e.target.value)} style={fieldStyle('district')}>
            {DISTRICTS.map(d => <option key={d} value={d}>{d}</option>)}
          </select>
        </Field>

        <Field name="address" label="Адрес *">
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <input
              placeholder="ул. Абая 1"
              value={form.address}
              aria-invalid={!!errors.address}
              onChange={e => {
                setField('address', e.target.value);
                setAddressStatus('idle');
              }}
              onBlur={() => setErrors(er => ({ ...er, address: validateField('address', form.address) }))}
              style={{ ...fieldStyle('address'), flex: 1 }}
            />
            <button type="button" onClick={validateAddress}
              disabled={addressStatus === 'checking'}
              style={{
                padding: '0.75rem 1rem', borderRadius: '8px',
                border: '1px solid var(--border)', background: 'var(--bg)',
                cursor: 'pointer', fontSize: '0.85rem', whiteSpace: 'nowrap',
                fontFamily: 'var(--font-body)',
              }}>
              {addressStatus === 'checking' ? '⏳' : '📍 Найти'}
            </button>
          </div>
          {addressStatus === 'valid' && (
            <span style={{ color: 'var(--pine)', fontSize: '0.8rem' }}>
              ✅ Адрес найден — уточните точку на карте
            </span>
          )}
          {addressStatus === 'invalid' && (
            <span style={{ color: 'var(--terracotta)', fontSize: '0.8rem' }}>
              ❌ Адрес не найден — уточните название улицы
            </span>
          )}
        </Field>

        <button type="button" onClick={() => setShowMap(!showMap)} style={{
          padding: '0.6rem', borderRadius: '8px',
          border: '1px dashed var(--border)', background: 'none',
          cursor: 'pointer', fontSize: '0.85rem', color: 'var(--ink-soft)',
          fontFamily: 'var(--font-body)',
        }}>
          {showMap ? '🗺 Скрыть карту' : '🗺 Выбрать точку на карте'}
        </button>

        {showMap && (
          <MapPicker
            lat={coords?.lat}
            lng={coords?.lng}
            onChange={(lat, lng) => setCoords({ lat, lng })}
          />
        )}
        {coords && (
          <p style={{ fontSize: '0.78rem', color: 'var(--ink-soft)', margin: 0 }}>
            Координаты: {coords.lat?.toFixed(5)}, {coords.lng?.toFixed(5)}
          </p>
        )}

        <Field name="rooms" label="Количество комнат *">
          <input
            type="number"
            placeholder="2"
            value={form.rooms}
            aria-invalid={!!errors.rooms}
            onChange={e => setField('rooms', e.target.value)}
            onBlur={() => setErrors(er => ({ ...er, rooms: validateField('rooms', form.rooms) }))}
            style={fieldStyle('rooms')}
          />
        </Field>

        <Field name="floor" label="Этаж">
          <input type="number" placeholder="3" value={form.floor}
            onChange={e => setField('floor', e.target.value)} style={fieldStyle('floor')} />
        </Field>

        <label style={{ fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <input type="checkbox" checked={form.has_furniture}
            onChange={e => setField('has_furniture', e.target.checked)} /> Есть мебель
        </label>
        <label style={{ fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <input type="checkbox" checked={form.has_wifi}
            onChange={e => setField('has_wifi', e.target.checked)} /> Есть Wi-Fi
        </label>
        <label style={{ fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <input type="checkbox" checked={form.has_washer}
            onChange={e => setField('has_washer', e.target.checked)} /> Есть бытовая техника
        </label>

        <PhotoUploader photos={photos} onChange={setPhotos} />

        {/* Липкая кнопка на мобильном — доступна без скролла */}
        <div className="sticky-submit">
          <button type="submit" style={{
            width: '100%',
            padding: '0.75rem', borderRadius: '8px',
            background: 'var(--terracotta)', color: '#fff',
            border: 'none', cursor: 'pointer', fontWeight: 600,
            fontFamily: 'var(--font-body)',
          }}>
            Опубликовать
          </button>
        </div>
      </form>
    </div>
  );
};