
'use client';

import { useState } from 'react';

const products = [
  {
    id: 1,
    name: 'Бургер фирменный',
    category: 'Основные блюда',
    price: 280,
    image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=600'
  },
  {
    id: 2,
    name: 'Пицца Маргарита',
    category: 'Основные блюда',
    price: 320,
    image: 'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?w=600'
  },
  {
    id: 3,
    name: 'Картофель фри',
    category: 'Закуски',
    price: 120,
    image: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=600'
  },
  {
    id: 4,
    name: 'Салат Цезарь',
    category: 'Закуски',
    price: 210,
    image: 'https://images.unsplash.com/photo-1546793665-c74683f339c1?w=600'
  },
  {
    id: 5,
    name: 'Кола',
    category: 'Напитки',
    price: 65,
    image: 'https://images.unsplash.com/photo-1554866585-cd94860890b7?w=600'
  },
  {
    id: 6,
    name: 'Кофе',
    category: 'Напитки',
    price: 75,
    image: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=600'
  }
];

const categories = ['Все', 'Основные блюда', 'Закуски', 'Напитки'];

export default function Home() {
  const [category, setCategory] = useState('Все');
  const [cart, setCart] = useState([]);
  const [table, setTable] = useState('1');

  const filtered = category === 'Все'
    ? products
    : products.filter(p => p.category === category);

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

  const total = cart.reduce(
    (sum, p) => sum + p.price * p.quantity, 0
  );

  return (
    <main className="container">
      <header className="header">
        <div>
          <div className="logo">🍽️ RESTAURANT</div>
          <div className="subtitle">Добро пожаловать!</div>
        </div>
        <div>🛒 {cart.reduce((s, p) => s + p.quantity, 0)}</div>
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
        {filtered.map(product => (
          <article className="product" key={product.id}>
            <img src={product.image} alt={product.name} />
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
        ))}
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
            <div key={p.id} style={{
              display: 'flex',
              justifyContent: 'space-between',
              padding: '10px 0',
              borderBottom: '1px solid #444'
            }}>
              <span>{p.name} × {p.quantity}</span>
              <b>{p.price * p.quantity} ₴</b>
            </div>
          ))
        )}

        <h3>Итого: {total} ₴</h3>

        <button
          className="add-button"
          disabled={cart.length === 0 || !table}
          onClick={() => alert(
            `Заказ для столика №${table}. Сумма: ${total} ₴. Следующим этапом подключим отправку заказа на сервер.`
          )}
        >
          Оформить заказ
        </button>
      </section>
    </main>
  );
}
