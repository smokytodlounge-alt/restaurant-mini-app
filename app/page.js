
'use client';

import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

const categories = [
  'Усі',
  'Бургери',
  'Піца',
  'Закуски',
  'Напої',
  'Десерти'
];

const limeButton = {
  background: '#B7F000',
  color: '#111111',
  border: '1px solid #B7F000',
  borderRadius: 10,
  padding: '11px 16px',
  fontWeight: 800,
  cursor: 'pointer'
};

const categoryButton = (active) => ({
  background: active ? '#B7F000' : '#202020',
  color: active ? '#111111' : '#B7F000',
  border: '1px solid #B7F000',
  borderRadius: 20,
  padding: '10px 17px',
  fontWeight: 700,
  cursor: 'pointer'
});

export default function Home() {
  const [products, setProducts] = useState([]);
  const [category, setCategory] = useState('Усі');
  const [cart, setCart] = useState([]);
  const [table, setTable] = useState('1');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    async function loadProducts() {
      const { data, error } = await supabase
        .from('products')
        .select('id, name, price, image_url, category_id')
        .eq('is_available', true)
        .order('id');

      if (error) {
        setError('Не вдалося завантажити меню: ' + error.message);
      } else {
        setProducts(data.map(p => ({
          ...p,
          price: Number(p.price)
        })));
      }

      setLoading(false);
    }

    loadProducts();
  }, []);

  const filtered = category === 'Усі'
    ? products
    : products.filter(p => {
        const categoryNames = {
          'Бургери': 1,
          'Піца': 2,
          'Закуски': 3,
          'Напої': 4,
          'Десерти': 5
        };

        return Number(p.category_id) === categoryNames[category];
      });

  const addToCart = (product) => {
    setError('');
    setMessage('');

    setCart(prev => {
      const found = prev.find(p => p.id === product.id);

      if (found) {
        return prev.map(p =>
          p.id === product.id
            ? { ...p, quantity: p.quantity + 1 }
            : p
        );
      }

      return [...prev, { ...product, quantity: 1 }];
    });
  };

  const changeQuantity = (id, amount) => {
    setCart(prev =>
      prev
        .map(p =>
          p.id === id
            ? { ...p, quantity: p.quantity + amount }
            : p
        )
        .filter(p => p.quantity > 0)
    );
  };

  const removeFromCart = (id) => {
    setCart(prev => prev.filter(p => p.id !== id));
  };

  const total = cart.reduce(
    (sum, p) => sum + p.price * p.quantity,
    0
  );

  const cartCount = cart.reduce(
    (sum, p) => sum + p.quantity,
    0
  );

  async function submitOrder() {
    if (cart.length === 0 || !table || Number(table) < 1) {
      return;
    }

    setSubmitting(true);
    setError('');
    setMessage('');

    try {
      const { data, error } = await supabase.rpc('create_order', {
        p_table_number: Number(table),
        p_total: total,
        p_items: cart.map(p => ({
          product_id: p.id,
          quantity: p.quantity
        }))
      });

      if (error) throw error;

      setCart([]);

      setMessage(
        `Дякуємо! Замовлення №${data} успішно оформлено.`
      );

      const { error: telegramError } =
        await supabase.functions.invoke('smart-handler-', {
          body: { order_id: data }
        });

      if (telegramError) {
        console.error('Telegram error:', telegramError);

        setMessage(
          `Замовлення №${data} оформлено, але повідомлення в Telegram не відправлено.`
        );
      } else {
        setMessage(
          `Дякуємо! Замовлення №${data} успішно оформлено. Повідомлення надіслано в Telegram.`
        );
      }

    } catch (err) {
      setError('Не вдалося оформити замовлення: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="container">
      <header className="header">
        <div>
          <div className="logo">🍽️ SMOKYTOD LOUNGE</div>
          <div className="subtitle">Ласкаво просимо!</div>
        </div>
        <div>🛒 {cartCount}</div>
      </header>

      <section style={{ marginTop: 25 }}>
        <h2>Наше меню</h2>
        <p className="subtitle">Обирайте улюблені страви</p>

        <label htmlFor="table">Номер столика:</label>
        <input
          id="table"
          type="number"
          min="1"
          value={table}
          onChange={e => setTable(e.target.value)}
          style={{
            display: 'block',
            padding: 12,
            marginTop: 8,
            width: 100,
            background: '#222',
            color: 'white',
            border: '1px solid #B7F000',
            borderRadius: 8
          }}
        />
      </section>

      <nav className="categories">
        {categories.map(c => (
          <button
            key={c}
            className={`category ${category === c ? 'active' : ''}`}
            style={categoryButton(category === c)}
            onClick={() => setCategory(c)}
          >
            {c}
          </button>
        ))}
      </nav>

      <section className="menu-grid">
        {loading ? (
          <p>Завантажуємо меню...</p>
        ) : error && products.length === 0 ? (
          <p>{error}</p>
        ) : filtered.length === 0 ? (
          <p>У цій категорії поки немає страв.</p>
        ) : (
          filtered.map(product => (
            <article className="product" key={product.id}>
              <img src={product.image_url} alt={product.name} />
              <div className="product-info">
                <h3>{product.name}</h3>
                <div className="price">{product.price} ₴</div>
                <button
                  className="add-button"
                  style={limeButton}
                  onClick={() => addToCart(product)}
                >
                  + Додати
                </button>
              </div>
            </article>
          ))
        )}
      </section>

      <section style={{
        marginTop: 30,
        padding: 20,
        background: '#202020',
        borderRadius: 15
      }}>
        <h2>🛒 Ваше замовлення</h2>

        {cart.length === 0 ? (
          <p className="subtitle">Кошик поки порожній</p>
        ) : (
          cart.map(p => (
            <div
              key={p.id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 10,
                padding: '12px 0',
                borderBottom: '1px solid #444'
              }}
            >
              <div>
                <b>{p.name}</b>
                <div>{p.price * p.quantity} ₴</div>
              </div>

              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10
              }}>
                <button
                  style={limeButton}
                  onClick={() => changeQuantity(p.id, -1)}
                >
                  −
                </button>
                <b>{p.quantity}</b>
                <button
                  style={limeButton}
                  onClick={() => changeQuantity(p.id, 1)}
                >
                  +
                </button>
                <button
                  style={limeButton}
                  onClick={() => removeFromCart(p.id)}
                >
                  🗑️
                </button>
              </div>
            </div>
          ))
        )}

        <h3>Разом: {total} ₴</h3>

        {error && (
          <p style={{ color: '#ff7777' }}>{error}</p>
        )}

        {message && (
          <p style={{ color: '#7ee69a', overflowWrap: 'anywhere' }}>
            {message}
          </p>
        )}

        <button
          className="add-button"
          style={{
            ...limeButton,
            opacity: cart.length === 0 || submitting ? 0.5 : 1,
            cursor: cart.length === 0 || submitting ? 'not-allowed' : 'pointer'
          }}
          disabled={
            cart.length === 0 ||
            !table ||
            Number(table) < 1 ||
            submitting
          }
          onClick={submitOrder}
        >
          {submitting ? 'Оформлюємо...' : 'Оформити замовлення'}
        </button>
      </section>
    </main>
  );
}
