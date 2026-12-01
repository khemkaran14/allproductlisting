#!/usr/bin/env bash
# Pull the latest code and restart the shop. Run as root: sudo bash /var/www/shop/deploy/update.sh
set -euo pipefail
cd /var/www/shop
sudo -u shop git pull --ff-only
sudo -u shop npm ci --omit=dev
systemctl restart shop
sleep 2
curl -fsS http://127.0.0.1:3000/healthz && echo " — shop is running"
