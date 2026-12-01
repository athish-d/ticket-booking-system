const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

const db = new Database(path.join(__dirname, '..', 'db', 'ticket-booking.sqlite'));
const schema = path.join(__dirname, '..', 'db', 'schema.sql');

db.pragma('journal_mode = WAL');
db.exec(fs.readFileSync(schema, 'utf8'));

module.exports = db;
