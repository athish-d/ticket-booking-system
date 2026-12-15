
require('dotenv').config();

const db = require('./db');
const createApp = require('./app');

const app = createApp(db);
const PORT = process.env.PORT || 5001;

const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`Ticket Booking API running on port ${PORT}`);
});

let shuttingDown = false;

async function gracefulShutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;

  console.log(`${signal} received. Shutting down gracefully...`);

  server.close(async (err) => {
    if (err) {
      console.error('HTTP server shutdown error:', err);
      process.exitCode = 1;
    }

    try {
      await db.end();
      console.log('PostgreSQL connection pool closed.');
    } catch (error) {
      console.error('PostgreSQL shutdown error:', error);
      process.exitCode = 1;
    }
  });
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
