'use client';

import { useState } from 'react';
import { supabase } from '../../lib/supabase';

export default function AdminPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  async function handleLogin(e) {
    e.preventDefault();
    setLoading(true);
    setMessage('');

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setMessage('Помилка входу. Перевір email і пароль.');
      setLoading(false);
      return;
    }

    const { data, error: adminError } = await supabase.rpc('is_admin');

    if (adminError || data !== true) {
      await supabase.auth.signOut();
      setMessage('У вас немає прав адміністратора.');
      setLoading(false);
      return;
    }

    setIsAdmin(true);
    setLoading(false);
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    setIsAdmin(false);
    setEmail('');
    setPassword('');
    setMessage('');
  }

  return (
    <main style={{
      minHeight: '100vh',
      background: '#111',
      color: '#fff',
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      padding: '20px',
      fontFamily: 'Arial, sans-serif'
    }}>
      <div style={{
        width: '100%',
        maxWidth: '400px',
        background: '#1d1d1d',
        padding: '30px',
        borderRadius: '14px'
      }}>
        <h1 style={{ textAlign: 'center' }}>
          SMOKYTOD LOUNGE
        </h1>

        {isAdmin ? (
          <>
            <h2>Панель адміністратора</h2>
            <p>Ви успішно увійшли!</p>
            <button onClick={handleLogout} style={buttonStyle}>
              Вийти
            </button>
          </>
        ) : (
          <form onSubmit={handleLogin}>
            <h2 style={{ textAlign: 'center' }}>
              Вхід адміністратора
            </h2>

            <input
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              style={inputStyle}
            />

            <input
              type="password"
              placeholder="Пароль"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              style={inputStyle}
            />

            {message && (
              <p style={{ color: '#ff7777' }}>{message}</p>
            )}

            <button
              type="submit"
              disabled={loading}
              style={buttonStyle}
            >
              {loading ? 'Зачекайте...' : 'Увійти'}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}

const inputStyle = {
  width: '100%',
  padding: '14px',
  marginTop: '14px',
  boxSizing: 'border-box',
  borderRadius: '8px',
  border: '1px solid #444',
  background: '#292929',
  color: '#fff',
  fontSize: '16px'
};

const buttonStyle = {
  width: '100%',
  padding: '14px',
  marginTop: '20px',
  border: 'none',
  borderRadius: '8px',
  background: '#d69b42',
  color: '#111',
  fontWeight: 'bold',
  fontSize: '16px',
  cursor: 'pointer'
};
