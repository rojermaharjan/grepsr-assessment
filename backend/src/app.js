const { body } = require("express-validator");
const cors = require("cors");
const express = require("express");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const { v4: uuidv4 } = require('uuid');

require("dotenv").config();

const extractionController = require("./controllers/extractionController");
const logger = require("./services/logger");
const database = require("./models/database");

const app = express();
const PORT = process.env.PORT || 3000;

// Security middleware
app.use(helmet());

// CORS configuration for Chrome extension
app.use(
  cors({
    origin: process.env.CORS_ORIGIN || "chrome-extension://*",
    credentials: true,
  })
);

// Rate limiting
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 60000, // 1 minute
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
  message: "Too many requests. Please try again later.",
});
app.use(limiter);

// Body parsing with size limit
app.use(express.json({ limit: process.env.MAX_BODY_SIZE || "10mb" }));

// Request logging middleware
app.use((req, res, next) => {
  const requestId = uuidv4();
  req.requestId = requestId;

  logger.info("Incoming request", {
    requestId,
    method: req.method,
    url: req.url,
    userAgent: req.get("User-Agent"),
    ip: req.ip,
  });

  res.setHeader("X-Request-ID", requestId);
  next();
});

// Health check endpoint
app.get("/health", (req, res) => {
  res.json({
    status: "healthy",
    timestamp: new Date().toISOString(),
    requestId: req.requestId,
  });
});

// Main extraction endpoint with validation
app.post(
  "/ingest",
  [
    body("url").isURL().withMessage("Invalid URL format"),
    body("html").isLength({ min: 1 }).withMessage("HTML content is required"),
    body("instruction")
      .isLength({ min: 1, max: 1000 })
      .withMessage("Instruction must be between 1-1000 characters"),
  ],
  extractionController.processExtraction
);

// Error handling middleware
app.use((error, req, res, next) => {
  logger.error("Unhandled error", {
    requestId: req.requestId,
    error: error.message,
    stack: error.stack,
  });

  res.status(500).json({
    error: "Internal server error",
    requestId: req.requestId,
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: "Not found",
    requestId: req.requestId,
  });
});

// Initialize database and start server
async function startServer() {
  try {
    await database.initialize();
    logger.info("Database initialized successfully");

    app.listen(PORT, () => {
      logger.info(`Server running on port ${PORT}`);
      console.log(`Server running on http://localhost:${PORT}`);
    });
  } catch (error) {
    logger.error("Failed to start server", { error: error.message });
    process.exit(1);
  }
}

// Graceful shutdown
process.on("SIGTERM", () => {
  logger.info("SIGTERM received, shutting down gracefully");
  process.exit(0);
});

process.on("SIGINT", () => {
  logger.info("SIGINT received, shutting down gracefully");
  process.exit(0);
});

if (require.main === module) {
  startServer();
}

module.exports = app;
