// PM2 Ecosystem Configuration for Abyan Portal
// Usage: pm2 start ecosystem.config.cjs --env production

module.exports = {
  apps: [
    {
      name: 'abyan-portal',
      script: 'server/index.mjs',
      cwd: '/var/www/abyan-portal',
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'production',
        PORT: 3000,
        SESSION_TTL_DAYS: 7,
        IDLE_TIMEOUT_MIN: 30,
      },
      // Graceful shutdown
      kill_timeout: 10000,
      listen_timeout: 5000,
      // Auto restart
      autorestart: true,
      max_restarts: 10,
      min_uptime: '5s',
      // Memory management
      max_memory_restart: '512M',
      // Logging
      error_file: '/var/log/abyan-portal/error.log',
      out_file: '/var/log/abyan-portal/out.log',
      merge_logs: true,
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      // Environment-specific
      env_production: {
        NODE_ENV: 'production',
        ADMIN_USERNAME: process.env.ADMIN_USERNAME || 'admin',
        // ADMIN_PASSWORD must be set via PM2 env or .env file
      },
    },
  ],
};
