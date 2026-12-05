
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const Database = require('better-sqlite3');
const fs = require('node:fs');
const path = require('node:path');

const createApp = require('../app');

let db;
let server;
let baseUrl;

before(async () => {
  db = new Database(':memory:');

  const schemaPath = path.join(__dirname, '../../db/schema.sql');
  const schema = fs.readFileSync(schemaPath, 'utf8');
  db.exec(schema);

  const app = createApp(db);

  server = app.listen(0);

  await new Promise(resolve => server.once('listening', resolve));

  const address = server.address();
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  if (server) {
    await new Promise((resolve, reject) =>
      server.close(err => err ? reject(err) : resolve())
    );
  }

  if (db) db.close();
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
  const response = await fetch(`${baseUrl}/api/tickets`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      event_name: 'DevOps Test Event',
      customer_name: 'Another User',
      seat_number: 'A10',
      show_date: '2026-12-10'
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
  const response = await fetch(`${baseUrl}/api/tickets/1`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'CANCELLED' })
  });

  const data = await response.json();

  assert.equal(response.status, 200);
  assert.equal(data.status, 'CANCELLED');
});

test('DELETE /api/tickets/:id deletes a booking', async () => {
  const response = await fetch(`${baseUrl}/api/tickets/1`, {
    method: 'DELETE'
  });

  assert.equal(response.status, 200);
});


test('GET /api/tickets returns all bookings', async () => {
  // Create a booking first
  await fetch(`${baseUrl}/api/tickets`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      event_name: 'Coverage Event',
      customer_name: 'Coverage User',
      seat_number: 'B10',
      show_date: '2026-12-15'
    })
  });

  const response = await fetch(`${baseUrl}/api/tickets`);
  const data = await response.json();

  assert.equal(response.status, 200);
  assert.ok(data.length > 0);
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
