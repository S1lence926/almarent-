import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { login } from '../api/auth';
import { useAuth } from '../context/AuthContext';

type Errors = { email?: string; password?: string };

export const Login = () => {
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState<Errors>({});
  const [serverError, setServerError] = useState('');
  const { login: authLogin } = useAuth();
  const navigate = useNavigate();

  const setField = (key: keyof typeof form, value: string) => {
    setForm(f => ({ ...f, [key]: value }));
    setErrors(e => ({ ...e, [key]: '' }));
  };

  const validate = (): Errors => {
    const next: Errors = {};
    if (!form.email.trim()) next.email = 'Введите email';
    else if (!/^\S+@\S+\.\S+$/.test(form.email)) next.email = 'Похоже, в email опечатка';
    if (!form.password) next.password = 'Введите пароль';
    return next;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError('');
    const next = validate();
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    try {
      const data = await login(form);
      authLogin(data.token, data.user);
      navigate('/');
    } catch {
      setServerError('Неверный email или пароль');
    }
  };

  const inputStyle = (hasError: boolean): React.CSSProperties => ({
    padding: '0.75rem', borderRadius: '8px',
    border: `1px solid ${hasError ? 'var(--terracotta)' : 'var(--border)'}`,
    fontFamily: 'var(--font-body)',
  });

  return (
    <div style={{ maxWidth: '400px', margin: '4rem auto', padding: '2rem', border: '1px solid var(--border)', borderRadius: '12px', background: 'var(--surface)' }}>
      <h2 style={{ marginBottom: '1.5rem' }}>Вход</h2>
      {serverError && <p className="form-summary" role="alert">{serverError}</p>}
      <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div className="field-group">
          <input
            type="email"
            placeholder="Email"
            value={form.email}
            aria-invalid={!!errors.email}
            onChange={e => setField('email', e.target.value)}
            style={inputStyle(!!errors.email)}
          />
          {errors.email && <span className="field-error-text" role="alert">{errors.email}</span>}
        </div>
        <div className="field-group">
          <input
            type="password"
            placeholder="Пароль"
            value={form.password}
            aria-invalid={!!errors.password}
            onChange={e => setField('password', e.target.value)}
            style={inputStyle(!!errors.password)}
          />
          {errors.password && <span className="field-error-text" role="alert">{errors.password}</span>}
        </div>
        <button type="submit" style={{ padding: '0.75rem', borderRadius: '8px', background: 'var(--terracotta)', color: '#fff', border: 'none', cursor: 'pointer', fontWeight: 600 }}>
          Войти
        </button>
      </form>
    </div>
  );
};