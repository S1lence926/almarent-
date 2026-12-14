import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { CitySelector } from './CitySelector';
import { ThemeToggle } from './ThemeToggle';

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `nav-link${isActive ? ' is-active' : ''}`;

export const Navbar = () => {
  const { user, logout, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  const handleLogout = () => {
    logout();
    setMenuOpen(false);
    navigate('/');
  };

  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          <Link to="/" className="brand" aria-label="AlmaRent — на главную">
            Alma<span>Rent</span>
          </Link>

          <nav className="nav-desktop" aria-label="Основная навигация">
            <NavLink to="/" end className={navLinkClass}>Каталог</NavLink>
            <NavLink to="/map" className={navLinkClass}>Карта</NavLink>
            {isAuthenticated && (
              <>
                <NavLink to="/favorites" className={navLinkClass}>Избранное</NavLink>
                <NavLink to="/chats" className={navLinkClass}>Чаты</NavLink>
                <NavLink to="/my-listings" className={navLinkClass}>Мои объявления</NavLink>
              </>
            )}
          </nav>

          <div className="header-actions">
            <CitySelector />
            <ThemeToggle />

            {isAuthenticated ? (
              <>
                <Link to="/listings/create" className="btn btn-primary btn-sm nav-desktop">
                  + Объявление
                </Link>
                <Link
                  to="/profile"
                  className="btn btn-icon"
                  aria-label="Профиль"
                  title={user?.name ?? 'Профиль'}
                >
                  {user?.name?.[0]?.toUpperCase() ?? 'П'}
                </Link>
                <button type="button" className="btn btn-ghost btn-sm nav-desktop" onClick={handleLogout}>
                  Выйти
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn-ghost btn-sm nav-desktop">Войти</Link>
                <Link to="/register" className="btn btn-secondary btn-sm nav-desktop">Регистрация</Link>
              </>
            )}

            <button
              type="button"
              className="burger"
              aria-label={menuOpen ? 'Закрыть меню' : 'Открыть меню'}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen(open => !open)}
            >
              {menuOpen ? '✕' : '☰'}
            </button>
          </div>
        </div>
      </header>

      {menuOpen && (
        <div className="mobile-menu">
          <Link to="/">Каталог</Link>
          <Link to="/map">Карта</Link>
          {isAuthenticated ? (
            <>
              <Link to="/favorites">Избранное</Link>
              <Link to="/chats">Чаты</Link>
              <Link to="/my-listings">Мои объявления</Link>
              <Link to="/profile">Профиль</Link>
              <button type="button" onClick={handleLogout}>Выйти</button>
              <Link to="/listings/create" className="btn btn-primary">+ Разместить объявление</Link>
            </>
          ) : (
            <>
              <Link to="/login">Войти</Link>
              <Link to="/register" className="btn btn-primary">Регистрация</Link>
            </>
          )}
        </div>
      )}
    </>
  );
};
