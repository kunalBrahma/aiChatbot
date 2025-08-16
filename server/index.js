const express = require('express');
const http = require('http');
const corsMiddleware = require('./config/cors');
const { port } = require('./config/env');
const { connect: connectDb } = require('./config/database');
const initializeWebSocket = require('./services/websocket');
const logger = require('./utils/logger');

const app = express();
const server = http.createServer(app);

// Middleware
app.use(corsMiddleware);

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'OK' });
});

// Initialize services
connectDb()
  .then(() => {
    logger.info('Starting server...');
    initializeWebSocket(server);
    server.listen(port, () => {
      logger.info(`Server is running on http://localhost:${port}`);
    });
  })
  .catch((error) => {
    logger.error('Failed to start server:', error);
    process.exit(1);
  });