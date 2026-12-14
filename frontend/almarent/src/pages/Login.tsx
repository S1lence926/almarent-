import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { login } from '../api/auth';
import { useAuth } from '../context/AuthContext';

type Errors = { email?: string; password?: string };

const DEMO_ACCOUNTS = [
  { email: 'tenant@demo.almarent.kz', label: 'Арендатор' },
  { email: 'landlord@demo.almarent.kz', label: 'Арендодатель' },
  { email: 'moderator@demo.almarent.kz', label: 'Модератор' },
];

export const Login = () => {
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState<Errors>({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { login: authLogin, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const redirectTo = (location.state as { from?: string } | null)?.from ?? '/';

  if (isAuthenticated) return <Navigate to={redirectTo} replace />;

  const setField = (key: keyof typeof form, value: string) => {
    setForm(current => ({ ...current, [key]: value }));
    setErrors(current => ({ ...current, [key]: '' }));
  };

  const validate = (): Errors => {
    const next: Errors = {};
    if (!form.email.trim()) next.email = 'Введите email';
    else if (!/^\S+@\S+\.\S+$/.test(form.email)) next.email = 'Похоже, в email опечатка';
    if (!form.password) next.password = 'Введите пароль';
    return next;
  };

  const authenticate = async (email: string, password: string) => {
    setSubmitting(true);
    setServerError('');
    try {
      const data = await login({ email, password });
      authLogin(data.token, data.user);
      navigate(redirectTo, { replace: true });
    } catch (error) {
      setServerError(error instanceof Error ? error.message : 'Не удалось войти. Проверьте email и пароль.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const next = validate();
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    await authenticate(form.email.trim(), form.password);
  };

  return (
    <div className="auth-page">
      <section className="auth-card">
        <span className="eyebrow">С возвращением</span>
        <h1>Вход в AlmaRent</h1>
        <p>Управляйте бронями, фото-актами и объявлениями в одном месте.</p>

        {serverError && <div className="form-alert" role="alert" style={{ marginBottom: '1rem' }}>{serverError}</div>}

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <label className="field">
            <span className="label">Email</span>
            <input
              className="input"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={form.email}
              aria-invalid={Boolean(errors.email)}
              onChange={event => setField('email', event.target.value)}
            />
            {errors.email && <span className="field-error" role="alert">{errors.email}</span>}
          </label>

          <label className="field">
            <span className="label">Пароль</span>
            <input
              className="input"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              value={form.password}
              aria-invalid={Boolean(errors.password)}
              onChange={event => setField('password', event.target.value)}
            />
            {errors.password && <span className="field-error" role="alert">{errors.password}</span>}
          </label>

          <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
            {submitting ? <><span className="spinner" /> Входим…</> : 'Войти'}
          </button>
        </form>

        <p className="auth-switch">Нет аккаунта? <Link to="/register">Зарегистрироваться</Link></p>

        <div className="demo-box">
          <h3>Демо-доступы</h3>
          <p>Пароль у всех аккаунтов: demo12345</p>
          <div className="demo-buttons">
            {DEMO_ACCOUNTS.map(account => (
              <button
                key={account.email}
                type="button"
                className="btn btn-secondary"
                disabled={submitting}
                onClick={() => authenticate(account.email, 'demo12345')}
              >
                {account.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      <aside className="auth-aside" aria-label="Как работает AlmaRent">
        <span className="hero-art-badge">TRUST &amp; STAY</span>
        <div>
          <h2>Аренда без сюрпризов — от брони до возврата залога</h2>
          <p>Даты проверяются сервером, а состояние квартиры фиксируется фото-актами.</p>
          <ul className="auth-benefits">
            <li><i>1</i>Бронирование без двойных продаж и пересечений</li>
            <li><i>2</i>Прозрачная цена: стоимость и залог 20%</li>
            <li><i>3</i>Спор по залогу решает независимый модератор</li>
          </ul>
        </div>
      </aside>
    </div>
  );
};
