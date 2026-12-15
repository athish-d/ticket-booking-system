
require('dotenv').config();

const express = require('express');
const cors = require('cors');

function createApp(db) {
  const app = express();

  const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:5173')
    .split(',')
    .map(o => o.trim());

  app.use(cors({
    origin: (origin, cb) => {
      if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
      cb(new Error(`CORS: origin "${origin}" not allowed`));
    },
  }));

  app.use(express.json());

function toDateStr(val) {
  if (!val) return null;

  if (val instanceof Date) {
    return val.toISOString().slice(0, 10);
  }

  return String(val).split('T')[0];
}

  // GET: Retrieve all tickets
  app.get('/api/tickets', async (req, res) => {
    try {
      const result = await db.query(
        `SELECT id, event_name, customer_name, seat_number,
                show_date, status, created_at, updated_at
         FROM tickets
         ORDER BY created_at DESC`
      );

      res.json(result.rows.map(row => ({
        ...row,
        show_date: toDateStr(row.show_date)
      })));
    } catch (err) {
      console.error('GET /api/tickets', err);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // POST: Create a new booking
  app.post('/api/tickets', async (req, res) => {
    const { event_name, customer_name, seat_number, show_date } = req.body;

    if (
      typeof event_name !== 'string' || !event_name.trim() ||
      typeof customer_name !== 'string' || !customer_name.trim() ||
      typeof seat_number !== 'string' || !seat_number.trim() ||
      !show_date
    ) {
      return res.status(400).json({
        error: 'event_name, customer_name, seat_number and show_date are required.',
      });
    }

    try {
      const result = await db.query(
        `INSERT INTO tickets
          (event_name, customer_name, seat_number, show_date)
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
        [
          event_name.trim(),
          customer_name.trim(),
          seat_number.trim(),
          show_date
        ]
      );

      const row = result.rows[0];

      res.status(201).json({
        ...row,
        show_date: toDateStr(row.show_date)
      });
    } catch (err) {
      if (err.code === '23505') {
        return res.status(409).json({
          error: `Seat "${seat_number}" for "${event_name}" on ${show_date} is already booked.`,
        });
      }

      console.error('POST /api/tickets', err);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // PATCH: Update booking status
  app.patch('/api/tickets/:id', async (req, res) => {
    const { id } = req.params;
    const { status } = req.body;

    if (!['BOOKED', 'CANCELLED'].includes(status)) {
      return res.status(400).json({
        error: 'status must be BOOKED or CANCELLED.'
      });
    }

    try {
      const result = await db.query(
        `UPDATE tickets
         SET status = $1, updated_at = CURRENT_TIMESTAMP
         WHERE id = $2
         RETURNING *`,
        [status, id]
      );

      if (result.rowCount === 0) {
        return res.status(404).json({ error: `Ticket ${id} not found.` });
      }

      const row = result.rows[0];

      res.json({
        ...row,
        show_date: toDateStr(row.show_date)
      });
    } catch (err) {
      console.error(`PATCH /api/tickets/${id}`, err);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // DELETE: Remove a booking
  app.delete('/api/tickets/:id', async (req, res) => {
    const { id } = req.params;

    try {
      const result = await db.query(
        'DELETE FROM tickets WHERE id = $1',
        [id]
      );

      if (result.rowCount === 0) {
        return res.status(404).json({ error: `Ticket ${id} not found.` });
      }

      res.json({ message: `Ticket ${id} deleted successfully.` });
    } catch (err) {
      console.error(`DELETE /api/tickets/${id}`, err);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  app.use((req, res) => res.status(404).json({ error: 'Route not found' }));

  return app;
}

module.exports = createApp;
