const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const { v4: uuidv4 } = require('uuid');
const path = require('path');

const app = express();
const PORT = 3001;

// CORS
app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') return res.sendStatus(200);
    next();
});

app.use(express.json());

// ========== РАЗДАЧА СТАТИКИ (фронтенд) ==========
app.use(express.static(path.join(__dirname, '../frontend')));
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

// ========== БАЗА ДАННЫХ ==========
const db = new sqlite3.Database('./database/tracker.db');

db.serialize(() => {
    db.run(`CREATE TABLE IF NOT EXISTS items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        name TEXT,
        qr_code TEXT,
        uv_tag TEXT,
        contact TEXT,
        last_location TEXT,
        last_seen DATETIME
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS scans (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        item_id INTEGER,
        location TEXT,
        scanned_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
});

// ========== API РОУТЫ ==========

// Получить все вещи пользователя
app.get('/api/items/:userId', (req, res) => {
    db.all("SELECT * FROM items WHERE user_id = ? ORDER BY id DESC",
        [req.params.userId],
        (err, rows) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json(rows || []);
        });
});

// Добавить вещь
app.post('/api/items', (req, res) => {
    const { user_id, name, uv_tag, contact } = req.body;
    const qr_code = uuidv4();

    db.run(
        "INSERT INTO items (user_id, name, qr_code, uv_tag, contact) VALUES (?, ?, ?, ?, ?)",
        [user_id, name, qr_code, uv_tag || null, contact || null],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ id: this.lastID, qr_code });
        }
    );
});

// Поиск вещи по QR или названию (частичное совпадение)
app.get('/api/items/find/:input', (req, res) => {
    const input = req.params.input;
    const searchPattern = `%${input}%`;

    // 1. Точное совпадение QR
    db.get("SELECT * FROM items WHERE qr_code = ?", [input], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (row) return res.json(row);

        // 2. Частичное совпадение QR
        db.get("SELECT * FROM items WHERE LOWER(qr_code) LIKE LOWER(?)", [searchPattern], (err2, row2) => {
            if (err2) return res.status(500).json({ error: err2.message });
            if (row2) return res.json(row2);

            // 3. Частичное совпадение по названию
            db.get("SELECT * FROM items WHERE LOWER(name) LIKE LOWER(?)", [searchPattern], (err3, row3) => {
                if (err3) return res.status(500).json({ error: err3.message });
                if (row3) return res.json(row3);

                res.status(404).json({ error: 'Вещь не найдена' });
            });
        });
    });
});

// Обновить локацию
app.put('/api/items/:id/location', (req, res) => {
    const { location } = req.body;
    const now = new Date().toISOString();

    db.run("UPDATE items SET last_location = ?, last_seen = ? WHERE id = ?",
        [location, now, req.params.id],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            db.run("INSERT INTO scans (item_id, location) VALUES (?, ?)",
                [req.params.id, location]);
            res.json({ success: true });
        });
});

// Получить историю (последние 10)
app.get('/api/items/:id/history', (req, res) => {
    db.all(
        "SELECT * FROM scans WHERE item_id = ? ORDER BY scanned_at DESC LIMIT 10",
        [req.params.id],
        (err, rows) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json(rows || []);
        });
});

// Удалить вещь
app.delete('/api/items/:id', (req, res) => {
    db.run("DELETE FROM items WHERE id = ?", [req.params.id], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true });
    });
});

// ========== ЗАПУСК ==========
app.listen(PORT, '0.0.0.0', () => {
    console.log(`✅ Сервер: http://localhost:${PORT}`);
    console.log(`✅ Фронтенд доступен по тому же адресу`);
});