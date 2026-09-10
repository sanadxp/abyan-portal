# Deployment Guide — Abyan Portal

## Quick Start (Development)

```bash
npm install
npm run dev          # Vite dev server on :5173
node server/index.mjs  # API server on :3001
```

## Production Deployment

### Prerequisites

- Node.js >= 18 (recommended: 22 LTS)
- Nginx (reverse proxy + TLS)
- PM2 or systemd (process management)
- Domain with TLS certificate

### 1. Environment Setup

```bash
# Copy and edit environment file
cp .env.example server/.env
# Edit server/.env with production credentials

# Required variables:
# ADMIN_USERNAME=admin
# ADMIN_PASSWORD=<strong-password>
# SESSION_TTL_DAYS=7
# IDLE_TIMEOUT_MIN=30
# CORS_ORIGINS=https://your-domain.com
```

### 2. Build

```bash
npm ci
npm run build
```

### 3. Process Management (PM2)

```bash
# Install PM2 globally
npm install -g pm2

# Start with ecosystem config
pm2 start deploy/ecosystem.config.cjs --env production

# Save PM2 process list
pm2 save

# Auto-start on boot
pm2 startup
```

### 4. Process Management (systemd)

```bash
# Copy service file
sudo cp deploy/abyan-portal.service /etc/systemd/system/

# Edit service file with correct paths
sudo nano /etc/systemd/system/abyan-portal.service

# Enable and start
sudo systemctl enable abyan-portal
sudo systemctl start abyan-portal
```

### 5. Nginx

```bash
# Copy config
sudo cp deploy/nginx.conf /etc/nginx/sites-available/abyan-portal

# Edit with your domain
sudo nano /etc/nginx/sites-available/abyan-portal

# Enable
sudo ln -s /etc/nginx/sites-available/abyan-portal /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

### 6. DNS

Point your domain to the server IP:
- A record: `abyan-portal.example.com` -> `YOUR_SERVER_IP`

### 7. TLS Certificate

```bash
# Using Let's Encrypt
sudo certbot certonly --nginx -d abyan-portal.example.com
```

## Backup

Backups run automatically every 6 hours (20 retained).

Manual backup:
```bash
node server/backup.mjs
```

## Monitoring

### Health Check
```bash
curl http://localhost:3001/health
# {"status":"ok","timestamp":"2026-09-09T..."}
```

### Logs
```bash
# PM2 logs
pm2 logs abyan-portal

# systemd logs
journalctl -u abyan-portal -f
```

## Rollback

```bash
# PM2
pm2 stop abyan-portal
pm2 delete abyan-portal
git checkout <previous-tag>
npm ci && npm run build
pm2 start deploy/ecosystem.config.cjs --env production

# systemd
sudo systemctl stop abyan-portal
git checkout <previous-tag>
npm ci && npm run build
sudo systemctl start abyan-portal
```
