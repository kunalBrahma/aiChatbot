const WebSocket = require('ws');
const logger = require('../utils/logger');
const { getOllamaResponse } = require('../utils/ollama');

// Map to store client information
const clients = new Map();
// Map for rate limiting AI messages
const rateLimit = new Map();

module.exports = (server) => {
  const wss = new WebSocket.Server({
    server,
    perMessageDeflate: false,
    maxPayload: 64 * 1024, // 64KB max payload
  });

  // Helper function to broadcast user list
  const broadcastUserList = () => {
    const users = Array.from(clients.entries())
      .filter(([socket, _]) => socket.readyState === WebSocket.OPEN)
      .map(([_, info]) => ({
        username: info.username,
        publicKey: info.publicKey,
      }));

    wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(JSON.stringify({ type: 'users', users }));
      }
    });
  };

  // Helper function to find client by username
  const findClientByUsername = (username) => {
    for (const [socket, info] of clients.entries()) {
      if (info.username === username && socket.readyState === WebSocket.OPEN) {
        return socket;
      }
    }
    return null;
  };

  wss.on('connection', (ws, req) => {
    logger.info(`New client connected from ${req.socket.remoteAddress}`);

    // Set up ping/pong for connection health
    ws.isAlive = true;
    ws.on('pong', () => {
      ws.isAlive = true;
    });

    ws.on('message', (message) => {
      try {
        const data = JSON.parse(message.toString());

        if (!data.type) {
          logger.error('Invalid message: Missing type');
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'error', message: 'Missing message type' }));
          }
          return;
        }

        if (data.type === 'join') {
          if (!data.username || !data.publicKey) {
            logger.error('Invalid join message: Missing username or publicKey');
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: 'error', message: 'Missing username or publicKey' }));
            }
            return;
          }

          // Check if username is already taken
          const existingUser = Array.from(clients.values()).find(client => client.username === data.username);
          if (existingUser) {
            logger.error(`Username ${data.username} is already taken`);
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: 'error', message: 'Username is already taken' }));
            }
            return;
          }

          // Store client info
          clients.set(ws, {
            username: data.username,
            publicKey: data.publicKey,
            joinedAt: new Date()
          });

          // Broadcast updated user list to all clients
          broadcastUserList();

          logger.info(`${data.username} joined the chat`);

        } else if (data.type === 'privateMessage') {
          if (!data.to || !data.from || !data.encryptedMessage) {
            logger.error('Invalid private message: Missing required fields');
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: 'error', message: 'Missing required fields for private message' }));
            }
            return;
          }

          // Verify sender
          const senderInfo = clients.get(ws);
          if (!senderInfo || senderInfo.username !== data.from) {
            logger.error('Invalid sender verification');
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: 'error', message: 'Sender verification failed' }));
            }
            return;
          }

          // Find recipient
          const recipientSocket = findClientByUsername(data.to);
          if (!recipientSocket) {
            logger.error(`Recipient ${data.to} not found or not connected`);
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: 'error', message: 'Recipient not found' }));
            }
            return;
          }

          // Send private message to recipient
          recipientSocket.send(JSON.stringify({
            type: 'privateMessage',
            from: data.from,
            to: data.to,
            encryptedMessage: data.encryptedMessage,
            timestamp: new Date().toLocaleTimeString(),
          }));

          logger.info(`Private message sent from ${data.from} to ${data.to}`);

        } else if (data.type === 'aiMessage') {
          if (!data.to || !data.from || !data.text) {
            logger.error('Invalid AI message: Missing required fields');
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: 'error', message: 'Missing required fields for AI message' }));
            }
            return;
          }

          const BOT_USERNAME = process.env.BOT_USERNAME || 'MedicalBot';
          if (data.to !== BOT_USERNAME) {
            logger.error(`AI message not addressed to ${BOT_USERNAME}`);
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: 'error', message: `AI message not addressed to ${BOT_USERNAME}` }));
            }
            return;
          }

          if (data.text.length > 1000) {
            logger.error('AI message too long');
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: 'error', message: 'Message too long' }));
            }
            return;
          }

          // Rate limiting
          const RATE_LIMIT_WINDOW = 60000; // 1 minute
          const MAX_REQUESTS = 10;
          const now = Date.now();
          let clientRequests = rateLimit.get(data.from) || [];
          clientRequests = clientRequests.filter(ts => now - ts < RATE_LIMIT_WINDOW);
          clientRequests.push(now);
          rateLimit.set(data.from, clientRequests);

          if (clientRequests.length > MAX_REQUESTS) {
            logger.error(`Rate limit exceeded for ${data.from}`);
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: 'error', message: 'Rate limit exceeded. Please try again later.' }));
            }
            return;
          }

          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'status', message: 'Processing your request...' }));
          }

          const sanitizedText = data.text.replace(/[\n\r]/g, ' '); // Sanitize input
          const systemPrompt = "You are a helpful medical customer support assistant. Answer the user's question clearly and empathetically.";
          const fullPrompt = `${systemPrompt}\nUser: ${sanitizedText}`;

          getOllamaResponse(fullPrompt, process.env.OLLAMA_MODEL || 'elixpo/llamamedicine:latest')
            .then(response => {
              if (ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({
                  type: 'aiMessage',
                  from: BOT_USERNAME,
                  to: data.from,
                  text: `${response}\n\nNote: This is not professional medical advice. Consult a doctor for accurate diagnosis and treatment.`
                }));
              }
            })
            .catch(error => {
              logger.error(`Ollama error: ${error.message}, Status: ${error.response?.status}, Data: ${JSON.stringify(error.response?.data)}`);
              if (ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({
                  type: 'error',
                  message: 'Failed to get AI response. Please try again.'
                }));
              }
            });

        } else {
          logger.error(`Unknown message type: ${data.type}`);
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'error', message: `Unknown message type: ${data.type}` }));
          }
        }

      } catch (error) {
        logger.error('Error processing message:', error);
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'error', message: 'Invalid message format' }));
        }
      }
    });

    ws.on('error', (error) => {
      logger.error('WebSocket error:', error);
      // Clean up client data if connection errored
      if (clients.has(ws)) {
        const clientInfo = clients.get(ws);
        logger.info(`Cleaning up client ${clientInfo.username} due to error`);
        clients.delete(ws);
        broadcastUserList();
      }
    });

    ws.on('close', (code, reason) => {
      const clientInfo = clients.get(ws);
      if (clientInfo) {
        logger.info(`${clientInfo.username} disconnected (code: ${code}, reason: ${reason.toString()})`);
        clients.delete(ws);
        // Broadcast updated user list to remaining clients
        broadcastUserList();
      } else {
        logger.info(`Unknown client disconnected (code: ${code}, reason: ${reason.toString()})`);
      }
    });
  });

  // Ping/pong heartbeat to detect broken connections
  const heartbeat = setInterval(() => {
    wss.clients.forEach((ws) => {
      if (ws.isAlive === false) {
        logger.info('Terminating broken connection');
        // Clean up before terminating
        if (clients.has(ws)) {
          const clientInfo = clients.get(ws);
          logger.info(`Cleaning up broken connection for ${clientInfo.username}`);
          clients.delete(ws);
        }
        ws.terminate();
        return;
      }

      ws.isAlive = false;
      if (ws.readyState === WebSocket.OPEN) {
        ws.ping();
      }
    });

    // Broadcast updated user list after cleanup
    broadcastUserList();
  }, 30000); // Check every 30 seconds

  wss.on('error', (error) => {
    logger.error('WebSocket server error:', error);
  });

  wss.on('close', () => {
    clearInterval(heartbeat);
    logger.info('WebSocket server closed');
  });

  logger.info('WebSocket server initialized for private messaging');
  return wss;
};