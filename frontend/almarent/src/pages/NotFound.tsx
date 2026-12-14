import { Link } from 'react-router-dom';

export const NotFound = () => (
  <div className="container not-found">
    <div className="not-found-code">404</div>
    <h1>Страница не найдена</h1>
    <p>Возможно, объявление сняли с публикации или ссылка устарела.</p>
    <div className="not-found-actions">
      <Link to="/" className="btn btn-primary">На главную</Link>
      <Link to="/map" className="btn btn-secondary">Посмотреть на карте</Link>
    </div>
  </div>
);
