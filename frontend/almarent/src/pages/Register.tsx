import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { register } from '../api/auth';
import { useAuth } from '../context/AuthContext';

type Errors = { name?: string; email?: string; password?: string };
type Role = 'tenant' | 'landlord';

export const Register = () => {
  const [form, setForm] = useState<{ name: string; email: string; password: string; role: Role }>({
    name: '',
    email: '',
    password: '',
    role: 'tenant',
  });
  const [errors, setErrors] = useState<Errors>({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  if (isAuthenticated) return <Navigate to="/" replace />;

  const setField = (key: keyof Errors, value: string) => {
    setForm(current => ({ ...current, [key]: value }));
    setErrors(current => ({ ...current, [key]: '' }));
  };

  const validate = (): Errors => {
    const next: Errors = {};
    if (!form.name.trim()) next.name = 'Введите имя';
    if (!form.email.trim()) next.email = 'Введите email';
    else if (!/^\S+@\S+\.\S+$/.test(form.email)) next.email = 'Похоже, в email опечатка';
    if (!form.password) next.password = 'Введите пароль';
    else if (form.password.length < 6) next.password = 'Минимум 6 символов';
    return next;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    const next = validate();
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSubmitting(true);
    setServerError('');
    try {
      const data = await register({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        role: form.role,
      });
      login(data.token, data.user);
      navigate('/', { replace: true });
    } catch (error) {
      setServerError(error instanceof Error ? error.message : 'Не удалось зарегистрироваться. Возможно, email уже занят.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <section className="auth-card">
        <span className="eyebrow">Новый аккаунт</span>
        <h1>Регистрация</h1>
        <p>Выберите, как вы планируете пользоваться AlmaRent — это можно изменить позже.</p>

        {serverError && <div className="form-alert" role="alert" style={{ marginBottom: '1rem' }}>{serverError}</div>}

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <div className="segmented" role="radiogroup" aria-label="Роль в сервисе">
            <button
              type="button"
              role="radio"
              aria-checked={form.role === 'tenant'}
              className={`segment${form.role === 'tenant' ? ' is-active' : ''}`}
              onClick={() => setForm(current => ({ ...current, role: 'tenant' }))}
            >
              Ищу жильё
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={form.role === 'landlord'}
              className={`segment${form.role === 'landlord' ? ' is-active' : ''}`}
              onClick={() => setForm(current => ({ ...current, role: 'landlord' }))}
            >
              Сдаю жильё
            </button>
          </div>

          <label className="field">
            <span className="label">Имя</span>
            <input
              className="input"
              autoComplete="name"
              placeholder="Как к вам обращаться"
              value={form.name}
              aria-invalid={Boolean(errors.name)}
              onChange={event => setField('name', event.target.value)}
            />
            {errors.name && <span className="field-error" role="alert">{errors.name}</span>}
          </label>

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
              autoComplete="new-password"
              placeholder="Минимум 6 символов"
              value={form.password}
              aria-invalid={Boolean(errors.password)}
              onChange={event => setField('password', event.target.value)}
            />
            {errors.password && <span className="field-error" role="alert">{errors.password}</span>}
          </label>

          <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
            {submitting ? <><span className="spinner" /> Создаём…</> : 'Создать аккаунт'}
          </button>
        </form>

        <p className="auth-switch">Уже есть аккаунт? <Link to="/login">Войти</Link></p>
      </section>

      <aside className="auth-aside" aria-label="Преимущества AlmaRent">
        <span className="hero-art-badge">ALMARENT</span>
        <div>
          <h2>Жильё в 16 городах Казахстана</h2>
          <p>От Алматы и Астаны до Актау и Атырау — с понятными ценами и безопасной сделкой.</p>
          <ul className="auth-benefits">
            <li><i>⌕</i>Фильтры по городу, району, цене и комнатам</li>
            <li><i>♥</i>Избранное и чаты с арендодателем</li>
            <li><i>✓</i>Фото-акты и возврат залога по правилам</li>
          </ul>
        </div>
      </aside>
    </div>
  );
};
