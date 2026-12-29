const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const path = require('path');
const db = require('./db');

const app = express();
const PORT = Number(process.env.PORT) || 3001;

const SECRET = process.env.JWT_SECRET ||
  (process.env.NODE_ENV === 'production' ? null : 'local-development-only-secret');

if (!SECRET) {
  throw new Error('JWT_SECRET must be set in production. Add it under Render > Environment.');
}

app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// Render health check
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

function auth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Please log in to continue' });
  }

  try {
    req.user = jwt.verify(header.slice(7), SECRET);
    return next();
  } catch {
    return res.status(401).json({ error: 'Session expired. Please log in again.' });
  }
}

app.post('/api/register', (req, res) => {
  const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body.password === 'string' ? req.body.password : '';

  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 6) {
    return res.status(400).json({ error: 'Name, valid email, and password (6+ chars) required' });
  }

  try {
    const hash = bcrypt.hashSync(password, 10);
    const info = db.prepare(
      'INSERT INTO users (name, email, password) VALUES (?, ?, ?)'
    ).run(name, email, hash);

    const user = { id: info.lastInsertRowid, name, email };
    const token = jwt.sign(user, SECRET, { expiresIn: '7d' });
    return res.status(201).json({ token, user });
  } catch (err) {
    if (err && err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return res.status(409).json({ error: 'Email is already registered' });
    }
    console.error('Registration error:', err);
    return res.status(500).json({ error: 'Registration failed. Please try again.' });
  }
});

app.post('/api/login', (req, res) => {
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body.password === 'string' ? req.body.password : '';

  try {
    const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (!row || !bcrypt.compareSync(password, row.password)) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const user = { id: row.id, name: row.name, email: row.email };
    const token = jwt.sign(user, SECRET, { expiresIn: '7d' });
    return res.json({ token, user });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Login failed. Please try again.' });
  }
});

app.get('/api/products', (req, res) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const sort = req.query.sort || '';

    let sql = 'SELECT * FROM products WHERE 1=1';
    const params = [];

    if (q) {
      sql += ' AND (name LIKE ? OR description LIKE ? OR category LIKE ?)';
      const like = `%${q}%`;
      params.push(like, like, like);
    }
    if (category && category !== 'All') {
      sql += ' AND category = ?';
      params.push(category);
    }

    if (sort === 'price_asc') sql += ' ORDER BY price ASC';
    else if (sort === 'price_desc') sql += ' ORDER BY price DESC';
    else sql += ' ORDER BY id ASC';

    return res.json(db.prepare(sql).all(...params));
  } catch (err) {
    console.error('Products error:', err);
    return res.status(500).json({ error: 'Unable to fetch products' });
  }
});

app.get('/api/products/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) {
    return res.status(400).json({ error: 'Invalid product ID' });
  }

  try {
    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
    if (!product) return res.status(404).json({ error: 'Product not found' });
    return res.json(product);
  } catch (err) {
    console.error('Product lookup error:', err);
    return res.status(500).json({ error: 'Unable to fetch product' });
  }
});

app.post('/api/orders', auth, (req, res) => {
  const { items } = req.body;
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Your cart is empty' });
  }

  const placeOrder = db.transaction((cartItems, userId) => {
    let total = 0;
    const verifiedItems = [];
    const getProd = db.prepare('SELECT * FROM products WHERE id = ?');
    const decStock = db.prepare(
      'UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?'
    );

    for (const item of cartItems) {
      const id = Number(item.id);
      const qty = Number(item.qty);
      if (!Number.isSafeInteger(id) || id < 1 ||
          !Number.isSafeInteger(qty) || qty < 1 || qty > 1000) {
        throw new Error('Invalid product or quantity');
      }

      const prod = getProd.get(id);
      if (!prod) throw new Error('One of the products no longer exists');
      if (prod.stock < qty) {
        throw new Error(`Only ${prod.stock} left in stock for ${prod.name}`);
      }

      const update = decStock.run(qty, prod.id, qty);
      if (update.changes !== 1) {
        throw new Error(`Not enough stock for ${prod.name}`);
      }

      total += prod.price * qty;
      verifiedItems.push({ id: prod.id, name: prod.name, price: prod.price, qty });
    }

    const info = db.prepare(
      'INSERT INTO orders (user_id, total, items_json) VALUES (?, ?, ?)'
    ).run(userId, total, JSON.stringify(verifiedItems));

    return {
      orderId: info.lastInsertRowid,
      total,
      items: verifiedItems,
      status: 'Confirmed'
    };
  });

  try {
    return res.status(201).json(placeOrder(items, req.user.id));
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

app.get('/api/orders', auth, (req, res) => {
  try {
    const rows = db.prepare(
      'SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC'
    ).all(req.user.id);

    return res.json(rows.map(row => ({
      ...row,
      items: JSON.parse(row.items_json)
    })));
  } catch (err) {
    console.error('Orders error:', err);
    return res.status(500).json({ error: 'Unable to fetch orders' });
  }
});

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API endpoint not found' });
});

const PORT = process.env.PORT || 3001;
const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server listening on http://0.0.0.0:${PORT}`);
});

server.keepAliveTimeout = 120 * 1000;
server.headersTimeout = 120 * 1000;
