
require('dotenv').config();

const { test, before, beforeEach, after } = require('node:test');
const assert = require('node:assert/strict');
const { Pool } = require('pg');

const createApp = require('../app');

// Explicitly connect tests to the test database.
// Never use the development database for automated tests.
const db = new Pool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 5432),
  database: 'ticketbooking_test',
  user: process.env.DB_USER || 'ticketadmin',
  password: process.env.DB_PASSWORD,
});

let server;
let baseUrl;

before(async () => {
  // Verify that tests are connected to the correct database.
  const result = await db.query('SELECT current_database() AS name');

  if (result.rows[0].name !== 'ticketbooking_test') {
    throw new Error('Tests must run against ticketbooking_test only');
  }

  const app = createApp(db);

  server = app.listen(0);

  await new Promise(resolve => server.once('listening', resolve));

  const address = server.address();
  baseUrl = `http://127.0.0.1:${address.port}`;
});

// Give every test a clean table and predictable IDs.
beforeEach(async () => {
  await db.query('TRUNCATE TABLE tickets RESTART IDENTITY');
});

after(async () => {
  if (server) {
    await new Promise((resolve, reject) =>
      server.close(err => err ? reject(err) : resolve())
    );
  }

  await db.end();
});

test('GET /api/tickets returns an empty list initially', async () => {
  const response = await fetch(`${baseUrl}/api/tickets`);
  const data = await response.json();

  assert.equal(response.status, 200);
  assert.deepEqual(data, []);
});

test('POST /api/tickets creates a booking', async () => {
  const response = await fetch(`${baseUrl}/api/tickets`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      event_name: 'DevOps Test Event',
      customer_name: 'Test User',
      seat_number: 'A10',
      show_date: '2026-12-10'
    })
  });

  const data = await response.json();

  assert.equal(response.status, 201);
  assert.equal(data.event_name, 'DevOps Test Event');
  assert.equal(data.seat_number, 'A10');
  assert.equal(data.status, 'BOOKED');
});

test('POST /api/tickets rejects duplicate seat booking', async () => {
  const booking = {
    event_name: 'DevOps Test Event',
    customer_name: 'Test User',
    seat_number: 'A10',
    show_date: '2026-12-10'
  };

  await fetch(`${baseUrl}/api/tickets`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(booking)
  });

  const response = await fetch(`${baseUrl}/api/tickets`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...booking,
      customer_name: 'Another User'
    })
  });

  assert.equal(response.status, 409);
});

test('POST /api/tickets rejects missing fields', async () => {
  const response = await fetch(`${baseUrl}/api/tickets`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ event_name: 'Incomplete Event' })
  });

  assert.equal(response.status, 400);
});

test('PATCH /api/tickets/:id cancels a booking', async () => {
  const created = await db.query(
    `INSERT INTO tickets
      (event_name, customer_name, seat_number, show_date)
     VALUES ($1, $2, $3, $4)
     RETURNING id`,
    ['Test Event', 'Test User', 'A1', '2026-12-10']
  );

  const id = created.rows[0].id;

  const response = await fetch(`${baseUrl}/api/tickets/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'CANCELLED' })
  });

  const data = await response.json();

  assert.equal(response.status, 200);
  assert.equal(data.status, 'CANCELLED');
});

test('DELETE /api/tickets/:id deletes a booking', async () => {
  const created = await db.query(
    `INSERT INTO tickets
      (event_name, customer_name, seat_number, show_date)
     VALUES ($1, $2, $3, $4)
     RETURNING id`,
    ['Test Event', 'Test User', 'A1', '2026-12-10']
  );

  const id = created.rows[0].id;

  const response = await fetch(`${baseUrl}/api/tickets/${id}`, {
    method: 'DELETE'
  });

  assert.equal(response.status, 200);
});

test('GET /api/tickets returns all bookings', async () => {
  await db.query(
    `INSERT INTO tickets
      (event_name, customer_name, seat_number, show_date)
     VALUES ($1, $2, $3, $4)`,
    ['Coverage Event', 'Coverage User', 'B10', '2026-12-15']
  );

  const response = await fetch(`${baseUrl}/api/tickets`);
  const data = await response.json();

  assert.equal(response.status, 200);
  assert.equal(data.length, 1);
});

test('PATCH rejects an invalid booking status', async () => {
  const response = await fetch(`${baseUrl}/api/tickets/1`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'INVALID' })
  });

  assert.equal(response.status, 400);
});

test('PATCH returns 404 for a missing ticket', async () => {
  const response = await fetch(`${baseUrl}/api/tickets/9999`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'CANCELLED' })
  });

  assert.equal(response.status, 404);
});

test('DELETE returns 404 for a missing ticket', async () => {
  const response = await fetch(`${baseUrl}/api/tickets/9999`, {
    method: 'DELETE'
  });

  assert.equal(response.status, 404);
});
