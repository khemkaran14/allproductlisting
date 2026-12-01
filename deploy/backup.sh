#!/usr/bin/env bash
# Daily backup of products, orders and uploaded files. Keeps the last 14 days.
set -euo pipefail
mkdir -p /root/shop-backups
tar -czf /root/shop-backups/shop-$(date +%F).tar.gz -C /var/lib shop
find /root/shop-backups -name 'shop-*.tar.gz' -mtime +14 -delete
