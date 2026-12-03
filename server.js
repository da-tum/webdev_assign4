require('dotenv').config();
const http = require('http');
const app = require('./src/app');
const { connectDB, registerGracefulShutdown } = require('./src/config/db');
const { initSocketServer } = require('./src/sockets/chatSocket');

const PORT = process.env.PORT || 5000;
const server = http.createServer(app);
const io = initSocketServer(server);

if (require.main === module) {
  connectDB().then(() => {
    server.listen(PORT, () => {
      console.log(`[server] listening on http://localhost:${PORT}`);
    });
    registerGracefulShutdown(server);
  });
}

module.exports = { app, server, io };
