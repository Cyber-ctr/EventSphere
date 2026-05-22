require('dotenv').config();

const app = require('./app');
const { initializeDatabase } = require('./config/db');

const PORT = process.env.PORT || 3000;

async function start() {
  try {
    // Initialize database tables
    await initializeDatabase();

    // Start HTTP server
    app.listen(PORT, () => {
      console.log(`\n🌐 EventSphere is running at http://localhost:${PORT}`);
      console.log(`📦 Environment: ${process.env.NODE_ENV || 'development'}`);
      console.log(`🗄️  Database: ${process.env.DB_NAME || 'eventsphere'} @ ${process.env.DB_HOST || 'localhost'}:${process.env.DB_PORT || 5432}\n`);
    });
  } catch (err) {
    console.error('❌ Failed to start EventSphere:', err);
    process.exit(1);
  }
}

start();
