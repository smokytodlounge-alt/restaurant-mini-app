
'use client';

import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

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
  const [categories, setCategories] = useState([]);
  const [category, setCategory] = useState('all');
  const [cart, setCart] = useState([]);
  const [table, setTable] = useState('1');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [reviewName, setReviewName] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewMessage, setReviewMessage] = useState('');
  const [reviewError, setReviewError] = useState('');

  useEffect(() => {
    async function loadMenu() {
      setLoading(true);
      setError('');

      const [
        { data: categoryData, error: categoryError },
        { data: productData, error: productError }
      ] = await Promise.all([
        supabase
          .from('categories')
          .select('id, name')
          .order('id'),
        supabase
          .from('products')
          .select('id, name, price, image_url, category_id')
          .eq('is_available', true)
          .order('id')
      ]);

      if (categoryError) {
        setError('Не вдалося завантажити категорії: ' + categoryError.message);
      } else {
        setCategories(categoryData || []);
      }

      if (productError) {
        setError(prev => (
          prev
            ? prev + ' Не вдалося завантажити меню: ' + productError.message
            : 'Не вдалося завантажити меню: ' + productError.message
        ));
      } else {
        setProducts((productData || []).map(p => ({
          ...p,
          price: Number(p.price)
        })));
      }

      setLoading(false);
    }

    loadMenu();
  }, []);

  const filtered = category === 'all'
    ? products
    : products.filter(p => Number(p.category_id) === Number(category));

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

  async function submitReview() {
    const cleanComment = reviewComment.trim();

    if (cleanComment.length < 3 || cleanComment.length > 1000) {
      setReviewError('Відгук має містити від 3 до 1000 символів.');
      return;
    }

    setReviewSubmitting(true);
    setReviewError('');
    setReviewMessage('');

    try {
      const { data: reviewId, error } = await supabase.rpc(
        'submit_review',
        {
          p_name: reviewName.trim() || null,
          p_rating: reviewRating,
          p_comment: cleanComment
        }
      );

      if (error) throw error;

      setReviewName('');
      setReviewComment('');
      setReviewRating(5);

      const { error: telegramError } =
        await supabase.functions.invoke('smart-handler-', {
          body: { review_id: reviewId }
        });

      if (telegramError) {
        console.error('Review Telegram error:', telegramError);

        setReviewMessage(
          'Дякуємо! Ваш відгук збережено, але сповіщення в Telegram не надіслано.'
        );
      } else {
        setReviewMessage(
          'Дякуємо! Ваш відгук успішно надіслано ❤️'
        );
      }

    } catch (err) {
      console.error('Review error:', err);
      setReviewError(
        'Не вдалося надіслати відгук. Спробуйте ще раз.'
      );
    } finally {
      setReviewSubmitting(false);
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
        <button
          key="all"
          className={`category ${category === 'all' ? 'active' : ''}`}
          style={categoryButton(category === 'all')}
          onClick={() => setCategory('all')}
        >
          Усі
        </button>

        {categories.map(c => {
          const categoryNameTranslations = {
            'Бургеры': 'Бургери',
            'Пицца': 'Піца',
            'Напитки': 'Напої',
            'Десерты': 'Десерти'
          };

          const displayName = categoryNameTranslations[c.name] || c.name;

          return (
            <button
              key={c.id}
              className={`category ${String(category) === String(c.id) ? 'active' : ''}`}
              style={categoryButton(String(category) === String(c.id))}
              onClick={() => setCategory(String(c.id))}
            >
              {displayName}
            </button>
          );
        })}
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

      {/* Форма відгуків */}
      <section style={{
        marginTop: 30,
        marginBottom: 30,
        padding: 22,
        background: '#202020',
        border: '1px solid #383838',
        borderRadius: 15
      }}>
        <h2 style={{ marginTop: 0 }}>Залишити відгук</h2>
        <p className="subtitle">
          Нам важлива ваша думка ❤️
        </p>

        <div style={{ marginBottom: 18 }}>
          <label>Ваша оцінка:</label>

          <div style={{
            display: 'flex',
            gap: 8,
            marginTop: 10
          }}>
            {[1, 2, 3, 4, 5].map(star => (
              <button
                key={star}
                type="button"
                aria-label={`Оцінка ${star}`}
                onClick={() => setReviewRating(star)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  padding: 2,
                  fontSize: 32,
                  cursor: 'pointer',
                  color: star <= reviewRating ? '#B7F000' : '#666'
                }}
              >
                ★
              </button>
            ))}
          </div>
        </div>

        <label htmlFor="reviewName">
          Ваше ім'я (необов'язково):
        </label>
        <input
          id="reviewName"
          type="text"
          maxLength={100}
          value={reviewName}
          onChange={e => setReviewName(e.target.value)}
          placeholder="Як до вас звертатися?"
          style={{
            display: 'block',
            width: '100%',
            boxSizing: 'border-box',
            padding: 13,
            marginTop: 8,
            marginBottom: 18,
            background: '#111',
            color: 'white',
            border: '1px solid #555',
            borderRadius: 8
          }}
        />

        <label htmlFor="reviewComment">Ваш відгук:</label>
        <textarea
          id="reviewComment"
          value={reviewComment}
          onChange={e => setReviewComment(e.target.value)}
          placeholder="Поділіться враженнями про наш заклад..."
          minLength={3}
          maxLength={1000}
          rows={5}
          style={{
            display: 'block',
            width: '100%',
            boxSizing: 'border-box',
            padding: 13,
            marginTop: 8,
            marginBottom: 18,
            background: '#111',
            color: 'white',
            border: '1px solid #555',
            borderRadius: 8,
            resize: 'vertical',
            fontFamily: 'inherit'
          }}
        />

        {reviewError && (
          <p style={{ color: '#ff7777' }}>{reviewError}</p>
        )}

        {reviewMessage && (
          <p style={{
            color: '#7ee69a',
            overflowWrap: 'anywhere'
          }}>
            {reviewMessage}
          </p>
        )}

        <button
          type="button"
          style={{
            ...limeButton,
            width: '100%',
            opacity: reviewSubmitting ? 0.5 : 1,
            cursor: reviewSubmitting ? 'not-allowed' : 'pointer'
          }}
          disabled={reviewSubmitting}
          onClick={submitReview}
        >
          {reviewSubmitting
            ? 'НАДСИЛАЄМО...'
            : 'НАДІСЛАТИ ВІДГУК'}
        </button>
      </section>
    </main>
  );
}
