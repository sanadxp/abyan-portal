if (-not $env:ADMIN_USERNAME) { $env:ADMIN_USERNAME = 'admin' }
if (-not $env:ADMIN_PASSWORD) { Write-Host 'WARNING: Set ADMIN_PASSWORD environment variable before running.' -ForegroundColor Yellow }
if (-not $env:SEED_PATH) { $env:SEED_PATH = 'src/data/projects.json' }
node server/index.mjs 2>&1 | Tee-Object -FilePath abyan-live.log