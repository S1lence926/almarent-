import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { formatDate, roleLabel } from '../utils/format';

export const Profile = () => {
  const { user, logout } = useAuth();
  if (!user) return null;

  const initials = user.name
    .split(' ')
    .filter(Boolean)
    .map(part => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return (
    <div className="container" style={{ maxWidth: 980 }}>
      <div className="profile-grid">
        <section className="profile-card">
          <div className="profile-head">
            <div className="avatar-lg">
              {user.avatar_url ? <img src={user.avatar_url} alt={user.name} /> : initials}
            </div>
            <div>
              <span className="eyebrow">Профиль</span>
              <h1>{user.name}</h1>
              <p className="muted">{user.email}</p>
            </div>
          </div>

          <div className="info-row">
            <span>Роль</span>
            <span>{roleLabel[user.role] ?? user.role}</span>
          </div>
          <div className="info-row">
            <span>Статус</span>
            <span>{user.is_premium ? 'Premium — приоритет в каталоге' : 'Базовый аккаунт'}</span>
          </div>
          {user.phone && (
            <div className="info-row">
              <span>Телефон</span>
              <span>{user.phone}</span>
            </div>
          )}
          {user.created_at && (
            <div className="info-row">
              <span>На AlmaRent с</span>
              <span>{formatDate(user.created_at)}</span>
            </div>
          )}

          <div className="row wrap" style={{ marginTop: '1.4rem' }}>
            <Link to="/my-listings" className="btn btn-primary">Мои объявления</Link>
            <Link to="/listings/create" className="btn btn-secondary">+ Новое объявление</Link>
            <button type="button" className="btn btn-ghost" onClick={logout}>Выйти</button>
          </div>
        </section>

        <aside>
          <section className="panel" style={{ padding: '1.4rem', marginBottom: '1rem' }}>
            <h2 style={{ fontSize: '1.1rem', marginBottom: '0.8rem' }}>Быстрые переходы</h2>
            <div className="quick-links">
              <Link to="/favorites" className="quick-link">Избранное <span>сохранённые варианты</span></Link>
              <Link to="/chats" className="quick-link">Чаты <span>переписка с арендодателями</span></Link>
              <Link to="/map" className="quick-link">Карта <span>варианты рядом</span></Link>
              <Link to="/" className="quick-link">Каталог <span>поиск жилья</span></Link>
            </div>
          </section>

          <section className="panel" style={{ padding: '1.4rem' }}>
            <h2 style={{ fontSize: '1.1rem', marginBottom: '0.5rem' }}>Безопасная сделка</h2>
            <p className="muted" style={{ fontSize: '0.85rem', lineHeight: 1.65 }}>
              Бронь создаётся без предоплаты: сначала блокируется сумма, затем вы заселяетесь
              и фиксируете состояние квартиры фото-актом. Залог 20% возвращается после выезда.
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
};
