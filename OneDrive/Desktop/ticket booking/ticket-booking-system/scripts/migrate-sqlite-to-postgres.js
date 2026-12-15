
const Database = require('../backend/node_modules/better-sqlite3');
const { Client } = require('../backend/node_modules/pg');

async function migrate() {
  // Read from the verified SQLite backup
  const sqlite = new Database(
    'backups/ticket-booking-before-postgres.sqlite',
    { readonly: true }
  );

  // Connect to local PostgreSQL
  const pg = new Client({
    host: '127.0.0.1',
    port: 5432,
    database: 'ticketbooking',
    user: 'ticketadmin',
    password: process.env.PGPASSWORD
  });

  try {
    if (!process.env.PGPASSWORD) {
      throw new Error('PGPASSWORD environment variable is missing');
    }

    await pg.connect();

    const rows = sqlite.prepare(`
      SELECT id, event_name, customer_name, seat_number,
             show_date, status, created_at, updated_at
      FROM tickets
      ORDER BY id
    `).all();

    await pg.query('BEGIN');

    const existing = await pg.query(
      'SELECT COUNT(*)::int AS total FROM tickets'
    );

    if (existing.rows[0].total !== 0) {
      throw new Error(
        'Target PostgreSQL table is not empty. Migration stopped.'
      );
    }

    for (const row of rows) {
      await pg.query(
        `INSERT INTO tickets
          (id, event_name, customer_name, seat_number,
           show_date, status, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          row.id,
          row.event_name,
          row.customer_name,
          row.seat_number,
          row.show_date,
          row.status,
          row.created_at,
          row.updated_at
        ]
      );
    }

    // Synchronize PostgreSQL's auto-increment sequence
    await pg.query(`
      SELECT setval(
        pg_get_serial_sequence('tickets', 'id'),
        COALESCE((SELECT MAX(id) FROM tickets), 1),
        EXISTS (SELECT 1 FROM tickets)
      )
    `);

    await pg.query('COMMIT');

    console.log('Migration completed successfully!');
    console.log('Records migrated:', rows.length);

    const verification = await pg.query(
      'SELECT id, event_name, customer_name, seat_number, show_date, status FROM tickets ORDER BY id'
    );

    console.table(verification.rows);

  } catch (error) {
    await pg.query('ROLLBACK').catch(() => {});
    console.error('Migration failed:', error.message);
    process.exitCode = 1;
  } finally {
    sqlite.close();
    await pg.end().catch(() => {});
  }
}

migrate();
