
'use client';

import { useEffect, useRef, useState } from 'react';
import { supabase } from '../../lib/supabase';

const emptyProduct = {
  name: '',
  description: '',
  price: '',
  category_id: '',
  image_url: '',
  is_available: true,
};

const statusLabels = {
  new: 'Нове замовлення',
  preparing: 'Готується',
  completed: 'Виконано',
};

export default function AdminPage() {
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [categories, setCategories] = useState([]);
  const [product, setProduct] = useState(emptyProduct);
  const [editingId, setEditingId] = useState(null);
  const [photo, setPhoto] = useState(null);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState('orders');

  const [categoryName, setCategoryName] = useState('');
  const [editingCategoryId, setEditingCategoryId] = useState(null);

  const [soundEnabled, setSoundEnabled] = useState(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('smokytod_sound') === 'on';
  });

  const knownOrderIds = useRef(null);
  const audioContext = useRef(null);

  useEffect(() => {
    checkAdmin();
  }, []);

  useEffect(() => {
    if (!isAdmin) return;

    const timer = setInterval(() => {
      loadOrders();
    }, 10000);

    return () => clearInterval(timer);
  }, [isAdmin]);

  function getAudioContext() {
    const AudioContextClass =
      window.AudioContext || window.webkitAudioContext;

    if (!AudioContextClass) return null;

    if (!audioContext.current) {
      audioContext.current = new AudioContextClass();
    }

    return audioContext.current;
  }

  function playNotification() {
    if (!soundEnabled) return;

    try {
      const context = getAudioContext();
      if (!context || context.state !== 'running') return;

      const playTone = (frequency, startTime) => {
        const oscillator = context.createOscillator();
        const gain = context.createGain();

        oscillator.connect(gain);
        gain.connect(context.destination);

        oscillator.type = 'sine';
        oscillator.frequency.value = frequency;

        gain.gain.setValueAtTime(0.001, startTime);
        gain.gain.linearRampToValueAtTime(0.3, startTime + 0.03);
        gain.gain.setValueAtTime(0.3, startTime + 0.18);
        gain.gain.exponentialRampToValueAtTime(
          0.001,
          startTime + 0.4
        );

        oscillator.start(startTime);
        oscillator.stop(startTime + 0.4);
      };

      playTone(880, context.currentTime);
      playTone(1100, context.currentTime + 0.45);
    } catch (error) {
      console.error('Помилка звуку:', error);
    }
  }

  async function enableSound() {
    try {
      const context = getAudioContext();

      if (!context) {
        setMessage('Ваш браузер не підтримує звукові сповіщення.');
        return;
      }

      await context.resume();

      if (context.state !== 'running') {
        setMessage('Не вдалося активувати звук. Спробуйте ще раз.');
        return;
      }

      localStorage.setItem('smokytod_sound', 'on');
      setSoundEnabled(true);

      const oscillator = context.createOscillator();
      const gain = context.createGain();

      oscillator.connect(gain);
      gain.connect(context.destination);

      oscillator.frequency.value = 880;
      gain.gain.setValueAtTime(0.2, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(
        0.001,
        context.currentTime + 0.3
      );

      oscillator.start();
      oscillator.stop(context.currentTime + 0.3);

      setMessage('🔔 Звукові сповіщення увімкнено!');
    } catch (error) {
      setMessage('Не вдалося увімкнути звук.');
    }
  }

  function disableSound() {
    localStorage.setItem('smokytod_sound', 'off');
    setSoundEnabled(false);
    setMessage('Звукові сповіщення вимкнено.');
  }

  useEffect(() => {
    if (!soundEnabled) return;

    function unlockSound() {
      try {
        const context = getAudioContext();
        if (context?.state === 'suspended') {
          context.resume();
        }
      } catch (error) {
        console.error(error);
      }
    }

    window.addEventListener('pointerdown', unlockSound);

    return () => {
      window.removeEventListener('pointerdown', unlockSound);
    };
  }, [soundEnabled]);

  async function checkAdmin() {
    const { data: sessionData } = await supabase.auth.getSession();

    if (!sessionData.session) {
      setLoading(false);
      return;
    }

    const { data, error } = await supabase.rpc('is_admin');

    if (!error && data === true) {
      setIsAdmin(true);
      await Promise.all([
        loadProducts(),
        loadOrders(),
        loadCategories(),
      ]);
    } else {
      await supabase.auth.signOut();
    }

    setLoading(false);
  }

  async function login(e) {
    e.preventDefault();
    setSaving(true);
    setMessage('');

    const form = new FormData(e.currentTarget);

    const { error } = await supabase.auth.signInWithPassword({
      email: form.get('email'),
      password: form.get('password'),
    });

    if (error) {
      setMessage('Помилка входу. Перевірте email і пароль.');
      setSaving(false);
      return;
    }

    const { data, error: adminError } = await supabase.rpc('is_admin');

    if (adminError || data !== true) {
      await supabase.auth.signOut();
      setMessage('У вас немає прав адміністратора.');
      setSaving(false);
      return;
    }

    setIsAdmin(true);
    await Promise.all([
      loadProducts(),
      loadOrders(),
      loadCategories(),
    ]);
    setSaving(false);
  }

  async function logout() {
    await supabase.auth.signOut();
    setIsAdmin(false);
    setProducts([]);
    setOrders([]);
    setCategories([]);
    knownOrderIds.current = null;
  }

  async function loadProducts() {
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .order('id', { ascending: true });

    if (error) {
      setMessage('Не вдалося завантажити страви: ' + error.message);
      return;
    }

    setProducts(data || []);
  }

  async function loadCategories() {
    const { data, error } = await supabase
      .from('categories')
      .select('id, name')
      .order('id', { ascending: true });

    if (error) {
      setMessage('Не вдалося завантажити категорії: ' + error.message);
      return;
    }

    setCategories(data || []);
  }

  async function loadOrders() {
    const { data, error } = await supabase
      .from('orders')
      .select(`
        id,
        table_number,
        status,
        total,
        created_at,
        order_items (
          id,
          product_name,
          quantity,
          price
        )
      `)
      .order('created_at', { ascending: false });

    if (error) {
      setMessage('Не вдалося завантажити замовлення: ' + error.message);
      return;
    }

    const newOrders = data || [];
    const currentIds = new Set(newOrders.map((order) => order.id));

    if (knownOrderIds.current === null) {
      knownOrderIds.current = currentIds;
    } else {
      const hasNewOrder = newOrders.some(
        (order) => !knownOrderIds.current.has(order.id)
      );

      if (hasNewOrder) {
        playNotification();
        setMessage('🔔 Надійшло нове замовлення!');
      }

      knownOrderIds.current = currentIds;
    }

    setOrders(newOrders);
  }

  async function changeOrderStatus(orderId, status) {
    const { error } = await supabase
      .from('orders')
      .update({ status })
      .eq('id', orderId);

    if (error) {
      setMessage('Помилка зміни статусу: ' + error.message);
      return;
    }

    setMessage('Статус замовлення оновлено!');
    await loadOrders();
  }

  function updateField(field, value) {
    setProduct((prev) => ({ ...prev, [field]: value }));
  }

  function startEdit(item) {
    setEditingId(item.id);
    setProduct({
      name: item.name || '',
      description: item.description || '',
      price: String(item.price ?? ''),
      category_id: String(item.category_id ?? ''),
      image_url: item.image_url || '',
      is_available: item.is_available,
    });
    setPhoto(null);
    setMessage('');
    setActiveTab('products');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function resetForm() {
    setProduct(emptyProduct);
    setEditingId(null);
    setPhoto(null);
  }

  async function saveProduct(e) {
    e.preventDefault();
    setSaving(true);
    setMessage('');

    try {
      let imageUrl = product.image_url;

      if (photo) {
        const extension = photo.name.split('.').pop();
        const fileName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`;

        const { error: uploadError } = await supabase.storage
          .from('menu-images')
          .upload(fileName, photo);

        if (uploadError) throw uploadError;

        const { data } = supabase.storage
          .from('menu-images')
          .getPublicUrl(fileName);

        imageUrl = data.publicUrl;
      }

      const payload = {
        name: product.name.trim(),
        description: product.description.trim(),
        price: Number(product.price),
        category_id: Number(product.category_id),
        image_url: imageUrl,
        is_available: product.is_available,
      };

      if (
        !payload.name ||
        !payload.category_id ||
        !Number.isFinite(payload.price) ||
        payload.price < 0
      ) {
        throw new Error('Перевірте назву, категорію та ціну.');
      }

      let result;

      if (editingId) {
        result = await supabase
          .from('products')
          .update(payload)
          .eq('id', editingId);
      } else {
        result = await supabase
          .from('products')
          .insert(payload);
      }

      if (result.error) throw result.error;

      setMessage(editingId ? 'Страву оновлено!' : 'Страву додано!');
      resetForm();
      await loadProducts();
    } catch (error) {
      setMessage('Помилка: ' + error.message);
    }

    setSaving(false);
  }

  async function toggleAvailability(item) {
    const { error } = await supabase
      .from('products')
      .update({ is_available: !item.is_available })
      .eq('id', item.id);

    if (error) {
      setMessage('Помилка: ' + error.message);
      return;
    }

    await loadProducts();
    setMessage('Статус страви змінено.');
  }

  async function deleteProduct(item) {
    const confirmed = window.confirm(
      `Ви справді хочете видалити страву «${item.name}»? Цю дію не можна скасувати.`
    );

    if (!confirmed) return;

    setSaving(true);
    setMessage('');

    try {
      const { error } = await supabase
        .from('products')
        .delete()
        .eq('id', item.id);

      if (error) throw error;

      if (editingId === item.id) resetForm();

      await loadProducts();
      setMessage(`Страву «${item.name}» видалено.`);
    } catch (error) {
      setMessage(
        'Не вдалося видалити страву: ' +
          error.message +
          ' Якщо страва є у старих замовленнях, база може забороняти її видалення.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function saveCategory(e) {
    e.preventDefault();

    const name = categoryName.trim();

    if (!name) {
      setMessage('Введіть назву категорії.');
      return;
    }

    setSaving(true);
    setMessage('');

    try {
      const duplicate = categories.some(
        (category) =>
          category.name.toLocaleLowerCase() === name.toLocaleLowerCase() &&
          category.id !== editingCategoryId
      );

      if (duplicate) {
        throw new Error('Категорія з такою назвою вже існує.');
      }

      let result;

      if (editingCategoryId) {
        result = await supabase
          .from('categories')
          .update({ name })
          .eq('id', editingCategoryId);
      } else {
        result = await supabase
          .from('categories')
          .insert({ name });
      }

      if (result.error) throw result.error;

      const wasEditing = Boolean(editingCategoryId);

      setCategoryName('');
      setEditingCategoryId(null);

      await loadCategories();

      setMessage(
        wasEditing
          ? 'Категорію перейменовано!'
          : 'Нову категорію додано!'
      );
    } catch (error) {
      setMessage('Помилка: ' + error.message);
    }

    setSaving(false);
  }

  function startEditCategory(category) {
    setEditingCategoryId(category.id);
    setCategoryName(category.name);
    setMessage('');
  }

  function cancelEditCategory() {
    setEditingCategoryId(null);
    setCategoryName('');
  }

  async function deleteCategory(category) {
    const { data: usedProducts, error: checkError } = await supabase
      .from('products')
      .select('id')
      .eq('category_id', category.id)
      .limit(1);

    if (checkError) {
      setMessage('Не вдалося перевірити страви: ' + checkError.message);
      return;
    }

    if (usedProducts && usedProducts.length > 0) {
      setMessage(
        `Категорію «${category.name}» не можна видалити: спочатку перенесіть або видаліть страви з неї.`
      );
      return;
    }

    const confirmed = window.confirm(
      `Видалити категорію «${category.name}»?`
    );

    if (!confirmed) return;

    setSaving(true);
    setMessage('');

    const { error } = await supabase
      .from('categories')
      .delete()
      .eq('id', category.id);

    if (error) {
      setMessage('Помилка видалення: ' + error.message);
    } else {
      await loadCategories();
      setMessage('Категорію видалено.');
    }

    setSaving(false);
  }

  if (loading) {
    return <main style={pageStyle}>Завантаження...</main>;
  }

  if (!isAdmin) {
    return (
      <main style={pageStyle}>
        <form onSubmit={login} style={panelStyle}>
          <h1>SMOKYTOD LOUNGE</h1>
          <h2>Вхід адміністратора</h2>

          <input
            name="email"
            type="email"
            placeholder="Email"
            required
            style={inputStyle}
          />

          <input
            name="password"
            type="password"
            placeholder="Пароль"
            required
            style={inputStyle}
          />

          {message && <p>{message}</p>}

          <button disabled={saving} style={buttonStyle}>
            {saving ? 'Зачекайте...' : 'Увійти'}
          </button>
        </form>
      </main>
    );
  }

  return (
    <main style={pageStyle}>
      <div style={{ maxWidth: 900, margin: '0 auto' }}>
        <header style={headerStyle}>
          <div>
            <h1>SMOKYTOD LOUNGE</h1>
            <p>Панель адміністратора</p>
          </div>
          <button onClick={logout} style={secondaryButton}>
            Вийти
          </button>
        </header>

        <section style={panelStyle}>
          <h2>Звукові сповіщення 🔔</h2>
          <p>
            {soundEnabled
              ? 'Звук увімкнено. Налаштування збережено.'
              : 'Звук вимкнено.'}
          </p>

          {soundEnabled ? (
            <button onClick={disableSound} style={secondaryButton}>
              Вимкнути звук
            </button>
          ) : (
            <button onClick={enableSound} style={buttonStyle}>
              Увімкнути звук 🔔
            </button>
          )}

          <small style={{ display: 'block', marginTop: 12 }}>
            Після перезавантаження браузер може вимагати першого натискання
            на сторінку для активації звуку.
          </small>
        </section>

        <nav style={tabsStyle}>
          <button
            onClick={() => {
              setActiveTab('orders');
              loadOrders();
            }}
            style={activeTab === 'orders' ? activeTabStyle : tabStyle}
          >
            Замовлення ({orders.length})
          </button>

          <button
            onClick={() => setActiveTab('products')}
            style={activeTab === 'products' ? activeTabStyle : tabStyle}
          >
            Меню ({products.length})
          </button>

          <button
            onClick={() => {
              setActiveTab('categories');
              loadCategories();
            }}
            style={activeTab === 'categories' ? activeTabStyle : tabStyle}
          >
            Категорії ({categories.length})
          </button>
        </nav>

        {message && (
          <div style={messageStyle}>
            {message}
          </div>
        )}

        {activeTab === 'orders' && (
          <section style={panelStyle}>
            <div style={sectionHeaderStyle}>
              <div>
                <h2>Замовлення</h2>
                <small>Автоматичне оновлення кожні 10 секунд</small>
              </div>
              <button onClick={loadOrders} style={secondaryButton}>
                Оновити
              </button>
            </div>

            {orders.length === 0 ? (
              <p>Поки що замовлень немає.</p>
            ) : (
              orders.map((order) => (
                <div key={order.id} style={orderStyle}>
                  <div style={sectionHeaderStyle}>
                    <div>
                      <h3>Замовлення №{order.id}</h3>
                      <p>Столик: {order.table_number || 'Не вказано'}</p>
                      <small>
                        {new Date(order.created_at).toLocaleString('uk-UA')}
                      </small>
                    </div>

                    <strong style={priceStyle}>
                      {Number(order.total).toFixed(2)} ₴
                    </strong>
                  </div>

                  <div style={{ marginTop: 14 }}>
                    <strong>Страви:</strong>

                    {(order.order_items || []).map((item) => (
                      <div key={item.id} style={orderItemStyle}>
                        <span>
                          {item.product_name} × {item.quantity}
                        </span>
                        <span>
                          {(Number(item.price) * item.quantity).toFixed(2)} ₴
                        </span>
                      </div>
                    ))}
                  </div>

                  <label style={{ display: 'block', marginTop: 16 }}>
                    Статус замовлення
                  </label>

                  <select
                    value={order.status}
                    onChange={(e) =>
                      changeOrderStatus(order.id, e.target.value)
                    }
                    style={inputStyle}
                  >
                    <option value="new">Нове замовлення</option>
                    <option value="preparing">Готується</option>
                    <option value="completed">Виконано</option>
                  </select>

                  <span style={statusStyle}>
                    {statusLabels[order.status] || order.status}
                  </span>
                </div>
              ))
            )}
          </section>
        )}

        {activeTab === 'products' && (
          <>
            <form onSubmit={saveProduct} style={panelStyle}>
              <h2>{editingId ? 'Редагувати страву' : 'Додати страву'}</h2>

              <label>Назва страви</label>
              <input
                value={product.name}
                onChange={(e) => updateField('name', e.target.value)}
                placeholder="Наприклад, Бургер фірмовий"
                required
                style={inputStyle}
              />

              <label>Опис</label>
              <textarea
                value={product.description}
                onChange={(e) => updateField('description', e.target.value)}
                placeholder="Опис страви"
                style={{ ...inputStyle, minHeight: 80 }}
              />

              <label>Ціна (₴)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={product.price}
                onChange={(e) => updateField('price', e.target.value)}
                required
                style={inputStyle}
              />

              <label>Категорія</label>
              <select
                value={product.category_id}
                onChange={(e) => updateField('category_id', e.target.value)}
                required
                style={inputStyle}
              >
                <option value="">Оберіть категорію</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>

              <label>Фотографія страви</label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setPhoto(e.target.files?.[0] || null)}
                style={inputStyle}
              />

              {photo && <p>Обрано фото: {photo.name}</p>}

              {!photo && product.image_url && (
                <img
                  src={product.image_url}
                  alt="Фото страви"
                  style={previewStyle}
                />
              )}

              <label style={{ display: 'flex', gap: 10, marginTop: 18 }}>
                <input
                  type="checkbox"
                  checked={product.is_available}
                  onChange={(e) =>
                    updateField('is_available', e.target.checked)
                  }
                />
                Показувати страву в меню
              </label>

              <button disabled={saving} style={buttonStyle}>
                {saving
                  ? 'Збереження...'
                  : editingId
                    ? 'Зберегти зміни'
                    : 'Додати страву'}
              </button>

              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  style={secondaryButton}
                >
                  Скасувати редагування
                </button>
              )}
            </form>

            <section style={panelStyle}>
              <h2>Меню ({products.length})</h2>

              {products.map((item) => (
                <div key={item.id} style={productStyle}>
                  {item.image_url && (
                    <img
                      src={item.image_url}
                      alt={item.name}
                      style={productImageStyle}
                    />
                  )}

                  <div style={{ flex: 1 }}>
                    <strong>{item.name}</strong>
                    <p>{item.price} ₴</p>
                    <small>
                      {categories.find(
                        (c) => c.id === Number(item.category_id)
                      )?.name || 'Категорія'} ·{' '}
                      {item.is_available ? 'У меню' : 'Приховано'}
                    </small>
                  </div>

                  <div style={productActionsStyle}>
                    <button
                      onClick={() => startEdit(item)}
                      style={secondaryButton}
                    >
                      Змінити
                    </button>

                    <button
                      onClick={() => toggleAvailability(item)}
                      style={secondaryButton}
                    >
                      {item.is_available ? 'Приховати' : 'Показати'}
                    </button>

                    <button
                      onClick={() => deleteProduct(item)}
                      style={deleteButton}
                      disabled={saving}
                    >
                      Видалити
                    </button>
                  </div>
                </div>
              ))}
            </section>
          </>
        )}

        {activeTab === 'categories' && (
          <>
            <form onSubmit={saveCategory} style={panelStyle}>
              <h2>
                {editingCategoryId
                  ? 'Перейменувати категорію'
                  : 'Додати категорію'}
              </h2>

              <label>Назва категорії</label>
              <input
                value={categoryName}
                onChange={(e) => setCategoryName(e.target.value)}
                placeholder="Наприклад, Сніданки"
                required
                style={inputStyle}
              />

              <button disabled={saving} style={buttonStyle}>
                {saving
                  ? 'Збереження...'
                  : editingCategoryId
                    ? 'Зберегти назву'
                    : 'Додати категорію'}
              </button>

              {editingCategoryId && (
                <button
                  type="button"
                  onClick={cancelEditCategory}
                  style={secondaryButton}
                >
                  Скасувати
                </button>
              )}
            </form>

            <section style={panelStyle}>
              <h2>Категорії ({categories.length})</h2>

              {categories.length === 0 ? (
                <p>Категорій поки немає.</p>
              ) : (
                categories.map((category) => (
                  <div key={category.id} style={productStyle}>
                    <div style={{ flex: 1 }}>
                      <strong>{category.name}</strong>
                    </div>

                    <div style={productActionsStyle}>
                      <button
                        onClick={() => startEditCategory(category)}
                        style={secondaryButton}
                        disabled={saving}
                      >
                        Перейменувати
                      </button>

                      <button
                        onClick={() => deleteCategory(category)}
                        style={deleteButton}
                        disabled={saving}
                      >
                        Видалити
                      </button>
                    </div>
                  </div>
                ))
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}

const pageStyle = {
  minHeight: '100vh',
  background: '#111',
  color: '#fff',
  padding: 20,
  fontFamily: 'Arial, sans-serif',
};

const panelStyle = {
  background: '#1d1d1d',
  padding: 24,
  borderRadius: 14,
  marginBottom: 24,
};

const headerStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  gap: 12,
  marginBottom: 24,
};

const inputStyle = {
  display: 'block',
  width: '100%',
  boxSizing: 'border-box',
  padding: 13,
  margin: '8px 0 18px',
  borderRadius: 8,
  border: '1px solid #444',
  background: '#292929',
  color: '#fff',
  fontSize: 16,
};

const buttonStyle = {
  width: '100%',
  padding: 14,
  marginTop: 18,
  border: 0,
  borderRadius: 8,
  background: '#d69b42',
  color: '#111',
  fontWeight: 'bold',
  cursor: 'pointer',
};

const secondaryButton = {
  padding: '10px 14px',
  border: '1px solid #777',
  borderRadius: 8,
  background: '#333',
  color: '#fff',
  cursor: 'pointer',
};

const deleteButton = {
  ...secondaryButton,
  border: '1px solid #a44',
  color: '#ff9999',
};

const previewStyle = {
  display: 'block',
  maxWidth: 200,
  maxHeight: 160,
  objectFit: 'cover',
  borderRadius: 8,
  marginTop: 10,
};

const productStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: 14,
  padding: '14px 0',
  borderBottom: '1px solid #444',
  flexWrap: 'wrap',
};

const productImageStyle = {
  width: 80,
  height: 80,
  objectFit: 'cover',
  borderRadius: 8,
};

const tabsStyle = {
  display: 'flex',
  gap: 10,
  marginBottom: 20,
  flexWrap: 'wrap',
};

const tabStyle = {
  ...secondaryButton,
  flex: 1,
  padding: 14,
};

const activeTabStyle = {
  ...tabStyle,
  background: '#d69b42',
  color: '#111',
  borderColor: '#d69b42',
  fontWeight: 'bold',
};

const messageStyle = {
  background: '#292929',
  padding: 14,
  borderRadius: 8,
  marginBottom: 20,
};

const orderStyle = {
  border: '1px solid #444',
  borderRadius: 10,
  padding: 18,
  marginTop: 16,
};

const orderItemStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  gap: 12,
  padding: '8px 0',
  borderBottom: '1px solid #333',
};

const sectionHeaderStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  gap: 12,
  flexWrap: 'wrap',
};

const priceStyle = {
  color: '#d69b42',
  fontSize: 20,
};

const statusStyle = {
  display: 'inline-block',
  color: '#d69b42',
  fontWeight: 'bold',
  marginTop: 4,
};

const productActionsStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: 8,
};
