module.exports = {
  apps: [
    {
      name: 'texmex-md',
      script: 'index.js',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '450M',
      env: {
        NODE_ENV: 'production',
        BOT_NAME: 'TEXMEX-MD',
        OWNER_NAME: 'TEXMEX-MD',
        // Matches .env so the dashboard URL stays http://127.0.0.1:20241
        // whether you launch via `npm start` or PM2. Same port also means a
        // manual `npm start` fails on EADDRINUSE instead of silently running a
        // second instance (two instances on one WhatsApp session = logout).
        PORT: 20241
      }
    }
  ]
};
