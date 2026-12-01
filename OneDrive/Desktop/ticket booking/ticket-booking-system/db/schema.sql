-- ============================================================
--  Ticket Booking System – SQLite Schema
-- ============================================================

CREATE TABLE IF NOT EXISTS tickets (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  event_name    TEXT NOT NULL CHECK (length(event_name) <= 150),
  customer_name TEXT NOT NULL CHECK (length(customer_name) <= 150),
  seat_number   TEXT NOT NULL CHECK (length(seat_number) <= 20),
  show_date     TEXT NOT NULL,
  status        TEXT NOT NULL DEFAULT 'BOOKED'
                CHECK (status IN ('BOOKED', 'CANCELLED')),
  created_at    TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  -- Prevent duplicate seat bookings for the same event on the same date
  UNIQUE (event_name, show_date, seat_number)
);
