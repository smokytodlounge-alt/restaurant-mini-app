
'use client';

import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

const categories = [
  'Все',
  'Бургеры',
  'Пицца',
  'Закуски',
  'Напитки',
  'Десерты'
];

export default function Home() {
  const [products, setProducts] = useState([]);
  const [category, setCategory] = useState('Все');
  const [cart, setCart] = useState([]);
  const [table, setTable] = useState('1');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadProducts() {
      const { data, error } = await supabase
        .from('products')
        .select('id, name, price, image_url, category_id')
        .eq('is_available', true)
        .order('id');

      if (error) {
        setError('Не удалось загрузить меню: ' + error.message);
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

  const filtered = category === 'Все'
    ? products
    : products.filter(p => {
        const categoryNames = {
          'Бургеры': 1,
          'Пицца': 2,
          'Закуски': 3,
          'Напитки': 4,
          'Десерты': 5
        };

        return p.category_id === categoryNames[category];
      });

  const addToCart = (product) => {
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

  return (
    <main className="container">
      <header className="header">
        <div>
          <div className="logo">🍽️ RESTAURANT</div>
          <div className="subtitle">Добро пожаловать!</div>
        </div>
        <div>🛒 {cartCount}</div>
      </header>

      <section style={{ marginTop: 25 }}>
        <h2>Наше меню</h2>
        <p className="subtitle">Выбирайте любимые блюда</p>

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
            border: '1px solid #555',
            borderRadius: 8
          }}
        />
      </section>

      <nav className="categories">
        {categories.map(c => (
          <button
            key={c}
            className={`category ${category === c ? 'active' : ''}`}
            onClick={() => setCategory(c)}
          >
            {c}
          </button>
        ))}
      </nav>

      <section className="menu-grid">
        {loading ? (
          <p>Загружаем меню...</p>
        ) : error ? (
          <p>{error}</p>
        ) : filtered.length === 0 ? (
          <p>В этой категории пока нет блюд.</p>
        ) : (
          filtered.map(product => (
            <article className="product" key={product.id}>
              <img
                src={product.image_url}
                alt={product.name}
              />
              <div className="product-info">
                <h3>{product.name}</h3>
                <div className="price">{product.price} ₴</div>
                <button
                  className="add-button"
                  onClick={() => addToCart(product)}
                >
                  + Добавить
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
        <h2>🛒 Ваш заказ</h2>

        {cart.length === 0 ? (
          <p className="subtitle">Корзина пока пустая</p>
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
                <button onClick={() => changeQuantity(p.id, -1)}>
                  −
                </button>
                <b>{p.quantity}</b>
                <button onClick={() => changeQuantity(p.id, 1)}>
                  +
                </button>
                <button onClick={() => removeFromCart(p.id)}>
                  🗑️
                </button>
              </div>
            </div>
          ))
        )}

        <h3>Итого: {total} ₴</h3>

        <button
          className="add-button"
          disabled={cart.length === 0 || !table || Number(table) < 1}
          onClick={() => alert(
            'Корзина работает! Следующим этапом подключим настоящее оформление заказа.'
          )}
        >
          Оформить заказ
        </button>
      </section>
    </main>
  );
}
