const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Database Connection
const db = new sqlite3.Database('./restaurant.db', (err) => {
    if (err) console.error(err.message);
    else console.log('Connected to SQLite Database.');
});

db.serialize(() => {
    db.run(`CREATE TABLE IF NOT EXISTS menu (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT, category TEXT, price REAL, img TEXT, desc TEXT
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT, username TEXT UNIQUE, password TEXT, role TEXT
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS orders (
        id TEXT PRIMARY KEY, customer TEXT, customerId TEXT,
        items TEXT, total REAL, paymentType TEXT, cardId TEXT,
        status TEXT, createdAt INTEGER, rating INTEGER, reviewText TEXT
    )`);

    db.get(`SELECT COUNT(*) as count FROM menu`, (err, row) => {
        if (row && row.count === 0) {
            const seedItems = [
                ["Très Bon Smash Burger", "Burgers", 10.99, "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=600", "Dual beef patties, melted cheddar, pickles & house sauce."],
                ["Creamy Fettuccine Alfredo", "Pasta", 13.50, "https://images.unsplash.com/photo-1645112411341-6c4fd023714a?w=600", "Silky parmesan cream sauce, fresh pasta, garlic herb infusion."],
                ["Spicy Penne Arrabbiata", "Pasta", 11.00, "https://images.unsplash.com/photo-1551183053-bf91a1d81141?w=600", "San Marzano tomatoes, fresh red chilies, olive oil."],
                ["Crispy Caesar Salad", "Salads", 8.99, "https://images.unsplash.com/photo-1550304943-4f24f54ddde9?w=600", "Crisp romaine, toasted croutons, shredded parmesan."],
                ["Golden Seasoned Fries", "Fries", 4.50, "https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=600", "Double-fried crispy potatoes with paprika seasoning."],
                ["Cold Pepsi Can", "Drinks", 2.00, "https://images.unsplash.com/photo-1629203851122-3726ecdf080e?w=600", "330ml ice cold refreshing Pepsi can."]
            ];
            const stmt = db.prepare(`INSERT INTO menu (name, category, price, img, desc) VALUES (?, ?, ?, ?, ?)`);
            seedItems.forEach(i => stmt.run(i));
            stmt.finalize();
        }
    });
});

// APIs
app.get('/api/menu', (req, res) => {
    db.all(`SELECT * FROM menu`, [], (err, rows) => res.json(rows || []));
});

app.post('/api/menu', (req, res) => {
    const { name, category, price, img, desc } = req.body;
    db.run(`INSERT INTO menu (name, category, price, img, desc) VALUES (?, ?, ?, ?, ?)`,
        [name, category, price, img, desc],
        function() { res.json({ id: this.lastID, name, category, price, img, desc }); }
    );
});

app.post('/api/auth/register', (req, res) => {
    const { name, username, password } = req.body;
    db.run(`INSERT INTO users (name, username, password, role) VALUES (?, ?, ?, 'customer')`,
        [name, username, password],
        (err) => {
            if (err) return res.status(400).json({ error: 'Username taken' });
            res.json({ name, username, role: 'customer' });
        }
    );
});

app.post('/api/auth/login', (req, res) => {
    const { username, password } = req.body;
    if (username === 'admin' && password === 'theadmin1234') {
        return res.json({ name: 'Administrator', username: 'admin', role: 'admin' });
    }
    if (username === 'driver' && password === 'driver1234') {
        return res.json({ name: 'Delivery Team', username: 'driver', role: 'driver' });
    }
    db.get(`SELECT * FROM users WHERE (username = ? OR name = ?) AND password = ?`, [username, username, password], (err, user) => {
        if (!user) return res.status(401).json({ error: 'Invalid login' });
        res.json({ name: user.name, username: user.username, role: user.role });
    });
});

app.get('/api/orders', (req, res) => {
    db.all(`SELECT * FROM orders ORDER BY createdAt DESC`, [], (err, rows) => res.json(rows || []));
});

app.post('/api/orders', (req, res) => {
    const { id, customer, customerId, items, total, paymentType, cardId, status, createdAt } = req.body;
    db.run(`INSERT INTO orders (id, customer, customerId, items, total, paymentType, cardId, status, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [id, customer, customerId, items, total, paymentType, cardId, status, createdAt],
        () => res.json({ success: true })
    );
});

app.patch('/api/orders/:id/status', (req, res) => {
    db.run(`UPDATE orders SET status = ? WHERE id = ?`, [req.body.status, req.params.id], () => res.json({ success: true }));
});

app.post('/api/orders/:id/review', (req, res) => {
    db.run(`UPDATE orders SET rating = ?, reviewText = ? WHERE id = ?`, [req.body.rating, req.body.reviewText, req.params.id], () => res.json({ success: true }));
});

app.listen(PORT, () => console.log(`Server running at http://localhost:${PORT}`));