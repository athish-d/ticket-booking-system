import { useState, useEffect, useCallback } from 'react';

const API = '/api/tickets';

// ── Helpers ──────────────────────────────────────────────────
const EMPTY_FORM = { event_name: '', customer_name: '', seat_number: '', show_date: '' };

function getLocalDateString() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function StatusBadge({ status }) {
  return (
    <span className={`badge ${status === 'BOOKED' ? 'badge-booked' : 'badge-cancelled'}`}>
      {status}
    </span>
  );
}

// ════════════════════════════════════════════════════════════
export default function App() {
  const [tickets,    setTickets]    = useState([]);
  const [form,       setForm]       = useState(EMPTY_FORM);
  const [loading,    setLoading]    = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error,      setError]      = useState('');
  const [success,    setSuccess]    = useState('');

  // ── Fetch all tickets ──────────────────────────────────────
  const fetchTickets = useCallback(async () => {
    setLoading(true);
    try {
      const res  = await fetch(API);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to fetch tickets');
      setTickets(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
  void fetchTickets();
}, [fetchTickets]);

  // ── Auto-clear flash messages ──────────────────────────────
  useEffect(() => {
    if (!error && !success) return;
    const id = setTimeout(() => { setError(''); setSuccess(''); }, 5000);
    return () => clearTimeout(id);
  }, [error, success]);

  // ── Form helpers ───────────────────────────────────────────
  const handleChange = e =>
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));

  // ── POST – create booking ──────────────────────────────────
  const handleSubmit = async e => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const { event_name, customer_name, seat_number, show_date } = form;
    if (!event_name || !customer_name || !seat_number || !show_date) {
      setError('All fields are required.');
      return;
    }

    if (show_date < getLocalDateString()) {
      setError('Show date cannot be in the past.');
      return;
    }

    setSubmitting(true);
    try {
      const res  = await fetch(API, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(form),
      });
      const data = await res.json();

      if (res.status === 409) {
        // Duplicate seat – surface the conflict clearly
        setError(`⚠️ Conflict: ${data.error}`);
        return;
      }
      if (!res.ok) throw new Error(data.error || 'Failed to create ticket');

      setSuccess(`✅ Ticket #${data.id} booked for "${data.event_name}" – Seat ${data.seat_number}`);
      setForm(EMPTY_FORM);
      await fetchTickets();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // ── PATCH – toggle status ──────────────────────────────────
  const handleToggleStatus = async ticket => {
    const nextStatus = ticket.status === 'BOOKED' ? 'CANCELLED' : 'BOOKED';
    try {
      const res  = await fetch(`${API}/${ticket.id}`, {
        method:  'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update status');

      setTickets(prev =>
        prev.map(t => (t.id === ticket.id ? data : t))
      );
      setSuccess(`Ticket #${ticket.id} marked as ${nextStatus}.`);
    } catch (err) {
      setError(err.message);
    }
  };

  // ── DELETE – remove ticket ─────────────────────────────────
  const handleDelete = async id => {
    if (!window.confirm(`Delete ticket #${id}? This cannot be undone.`)) return;
    try {
      const res  = await fetch(`${API}/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete ticket');

      setTickets(prev => prev.filter(t => t.id !== id));
      setSuccess(`Ticket #${id} deleted.`);
    } catch (err) {
      setError(err.message);
    }
  };

  // ── Render ─────────────────────────────────────────────────
  return (
    <div className="app-wrapper">
      {/* ── Header ── */}
      <header className="app-header">
        <h1>🎟️ Ticket Booking System</h1>
        <p>Book, manage, and track event seat reservations</p>
      </header>

      {/* ── Flash messages ── */}
      {error   && <div className="alert alert-error"   role="alert">{error}</div>}
      {success && <div className="alert alert-success" role="status">{success}</div>}

      {/* ── Booking form ── */}
      <section className="card">
        <h2 className="card-title">📋 New Booking</h2>
        <form className="booking-form" onSubmit={handleSubmit} noValidate>

          <div className="form-group">
            <label htmlFor="event_name">Event Name</label>
            <input
              id="event_name"
              name="event_name"
              type="text"
              placeholder="e.g. Coldplay World Tour"
              value={form.event_name}
              onChange={handleChange}
              autoComplete="off"
            />
          </div>

          <div className="form-group">
            <label htmlFor="customer_name">Customer Name</label>
            <input
              id="customer_name"
              name="customer_name"
              type="text"
              placeholder="e.g. Jane Doe"
              value={form.customer_name}
              onChange={handleChange}
              autoComplete="name"
            />
          </div>

          <div className="form-group">
            <label htmlFor="seat_number">Seat Number</label>
            <input
              id="seat_number"
              name="seat_number"
              type="text"
              placeholder="e.g. A12"
              value={form.seat_number}
              onChange={handleChange}
              autoComplete="off"
            />
          </div>

          <div className="form-group">
            <label htmlFor="show_date">Show Date</label>
            <input
              id="show_date"
              name="show_date"
              type="date"
              min={getLocalDateString()}
              value={form.show_date}
              onChange={handleChange}
            />
          </div>

          <div className="form-submit-row">
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
            >
              {submitting ? '⏳ Booking…' : '🎟️ Book Ticket'}
            </button>
          </div>

        </form>
      </section>

      {/* ── Tickets table ── */}
      <section className="card">
        <h2 className="card-title">
          📄 All Bookings
          <span style={{ marginLeft: 'auto', fontSize: '0.8rem', fontWeight: 400, color: '#718096' }}>
            {tickets.length} record{tickets.length !== 1 ? 's' : ''}
          </span>
        </h2>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Event</th>
                <th>Customer</th>
                <th>Seat</th>
                <th>Date</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr className="loading-row">
                  <td colSpan={7}>Loading tickets…</td>
                </tr>
              ) : tickets.length === 0 ? (
                <tr className="loading-row">
                  <td colSpan={7}>No bookings yet. Create one above!</td>
                </tr>
              ) : (
                tickets.map(ticket => (
                  <tr key={ticket.id}>
                    <td>{ticket.id}</td>
                    <td>{ticket.event_name}</td>
                    <td>{ticket.customer_name}</td>
                    <td><strong>{ticket.seat_number}</strong></td>
                    <td>{ticket.show_date}</td>
                    <td><StatusBadge status={ticket.status} /></td>
                    <td>
                      <div className="action-cell">
                        {ticket.status === 'BOOKED' ? (
                          <button
                            className="btn btn-warning"
                            onClick={() => handleToggleStatus(ticket)}
                            title="Cancel this booking"
                          >
                            Cancel
                          </button>
                        ) : (
                          <button
                            className="btn btn-success"
                            onClick={() => handleToggleStatus(ticket)}
                            title="Reinstate this booking"
                          >
                            Re-book
                          </button>
                        )}
                        <button
                          className="btn btn-danger"
                          onClick={() => handleDelete(ticket.id)}
                          title="Delete permanently"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
