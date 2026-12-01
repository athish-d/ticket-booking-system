// server.js – Express entry-point
require('dotenv').config();

const express  = require('express');
const cors     = require('cors');
const db       = require('./db');

const app  = express();
const PORT = process.env.PORT || 5001;

// ── Middleware ────────────────────────────────────────────────
const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:5173')
  .split(',')
  .map(o => o.trim());

app.use(cors({
  origin: (origin, cb) => {
    // Allow requests with no origin (e.g. curl, Postman)
    if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
    cb(new Error(`CORS: origin "${origin}" not allowed`));
  },
}));

app.use(express.json());

// ── Helper: format a date value to YYYY-MM-DD ────────────────
function toDateStr(val) {
  if (!val) return null;
  return String(val).split('T')[0];
}

// ════════════════════════════════════════════════════════════
//  GET /api/tickets  – list all tickets (newest first)
// ════════════════════════════════════════════════════════════
app.get('/api/tickets', (req, res) => {
  try {
    const rows = db.prepare(
      `SELECT id, event_name, customer_name, seat_number,
              show_date, status, created_at, updated_at
       FROM tickets
       ORDER BY created_at DESC`
    ).all();

    const tickets = rows.map(r => ({ ...r, show_date: toDateStr(r.show_date) }));
    res.json(tickets);
  } catch (err) {
    console.error('GET /api/tickets', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ════════════════════════════════════════════════════════════
//  POST /api/tickets  – create a new booking
//  Body: { event_name, customer_name, seat_number, show_date }
// ════════════════════════════════════════════════════════════
app.post('/api/tickets', (req, res) => {
  const { event_name, customer_name, seat_number, show_date } = req.body;

  // Basic validation
  if (!event_name || !customer_name || !seat_number || !show_date) {
    return res.status(400).json({
      error: 'event_name, customer_name, seat_number and show_date are required.',
    });
  }

  try {
    const result = db.prepare(
      `INSERT INTO tickets (event_name, customer_name, seat_number, show_date)
       VALUES (?, ?, ?, ?)`
    ).run(event_name.trim(), customer_name.trim(), seat_number.trim(), show_date);

    const row = db.prepare('SELECT * FROM tickets WHERE id = ?')
      .get(result.lastInsertRowid);

    const ticket = { ...row, show_date: toDateStr(row.show_date) };
    res.status(201).json(ticket);
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return res.status(409).json({
        error: `Seat "${seat_number}" for "${event_name}" on ${show_date} is already booked.`,
      });
    }
    console.error('POST /api/tickets', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ════════════════════════════════════════════════════════════
//  PATCH /api/tickets/:id  – toggle booking status
//  Body: { status: 'BOOKED' | 'CANCELLED' }
// ════════════════════════════════════════════════════════════
app.patch('/api/tickets/:id', (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  if (!['BOOKED', 'CANCELLED'].includes(status)) {
    return res.status(400).json({ error: 'status must be BOOKED or CANCELLED.' });
  }

  try {
    const result = db.prepare(
      'UPDATE tickets SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
    ).run(status, id);

    if (result.changes === 0) {
      return res.status(404).json({ error: `Ticket ${id} not found.` });
    }

    const row = db.prepare('SELECT * FROM tickets WHERE id = ?').get(id);
    const ticket = { ...row, show_date: toDateStr(row.show_date) };
    res.json(ticket);
  } catch (err) {
    console.error(`PATCH /api/tickets/${id}`, err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ════════════════════════════════════════════════════════════
//  DELETE /api/tickets/:id  – remove a booking
// ════════════════════════════════════════════════════════════
app.delete('/api/tickets/:id', (req, res) => {
  const { id } = req.params;

  try {
    const result = db.prepare('DELETE FROM tickets WHERE id = ?').run(id);

    if (result.changes === 0) {
      return res.status(404).json({ error: `Ticket ${id} not found.` });
    }

    res.json({ message: `Ticket ${id} deleted successfully.` });
  } catch (err) {
    console.error(`DELETE /api/tickets/${id}`, err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ── 404 catch-all ─────────────────────────────────────────────
app.use((req, res) => res.status(404).json({ error: 'Route not found' }));

// ── Start ─────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`✅  Ticket Booking API running on http://localhost:${PORT}`);
});
