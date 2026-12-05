
require('dotenv').config();

const db = require('./db');
const createApp = require('./app');

const app = createApp(db);
const PORT = process.env.PORT || 5001;

app.listen(PORT, () => {
  console.log(`Ticket Booking API running on http://localhost:${PORT}`);
});

