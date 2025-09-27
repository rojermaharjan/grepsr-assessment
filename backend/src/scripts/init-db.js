const database = require("../models/database");
const logger = require("../services/logger");

async function initializeDatabase() {
  try {
    console.log("Initializing database...");
    await database.initialize();
    console.log("✅ Database initialized successfully");
    process.exit(0);
  } catch (error) {
    console.error("❌ Database initialization failed:", error.message);
    logger.error("Database initialization failed", { error: error.message });
    process.exit(1);
  }
}

initializeDatabase();
