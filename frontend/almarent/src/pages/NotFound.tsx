import { Link } from 'react-router-dom';

/**
 * Страница 404 (идея 3 из шорт-листа).
 * Шапка сайта остаётся на месте (Navbar вне Routes),
 * поэтому пользователь не «вылетает» из продукта.
 */
export const NotFound = () => {
  return (
    <div className="container not-found">
      <div className="not-found-code">404</div>
      <h2 style={{ margin: '1rem 0 0.5rem' }}>Такой страницы не существует</h2>
      <p style={{ color: 'var(--ink-soft)', fontSize: '0.92rem', marginBottom: '1.75rem' }}>
        Возможно, объявление снято с публикации или ссылка устарела.
      </p>
      <Link to="/" className="btn-primary">На главную</Link>
      <Link to="/map" className="btn-secondary">К поиску на карте</Link>
    </div>
  );
};