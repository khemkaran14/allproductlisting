# Deploy on a Hostinger VPS at shop.livelifetricks.com

Assumes a Hostinger KVM VPS with the **Ubuntu 22.04 or 24.04** template. Run the commands as `root` over SSH.

## 1. Point the subdomain at the VPS

hPanel → **Domains** → livelifetricks.com → **DNS / Nameservers** → add a record:

| Type | Name | Points to | TTL |
|------|------|-----------|-----|
| A    | shop | *your VPS IP* (hPanel → VPS → Overview) | 3600 |

If the domain's DNS is managed somewhere else (e.g. Cloudflare), add the same record there. On Cloudflare, set it to **DNS only** (grey cloud) until SSL is working.

Check it from your computer: `ping shop.livelifetricks.com` should show the VPS IP. This can take a few minutes, sometimes up to an hour.

## 2. Install Node.js, nginx, git and certbot

```bash
ssh root@YOUR_VPS_IP
apt update && apt upgrade -y
curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt install -y nodejs nginx git certbot python3-certbot-nginx ufw
node -v   # should print v22.x
```

Firewall: allow SSH, HTTP and HTTPS.

```bash
ufw allow OpenSSH
ufw allow 'Nginx Full'
ufw --force enable
```

If you enabled the **Hostinger firewall** in hPanel (VPS → Security → Firewall), allow ports 22, 80 and 443 there too.

## 3. Get the code (private repo, read-only deploy key)

```bash
useradd --system --create-home --shell /bin/bash shop
mkdir -p /var/www/shop /var/lib/shop
chown shop:shop /var/www/shop /var/lib/shop
sudo -u shop ssh-keygen -t ed25519 -N "" -f /home/shop/.ssh/id_ed25519
cat /home/shop/.ssh/id_ed25519.pub
```

Copy the printed key → GitHub → `khemkaran14/allproductlisting` → **Settings → Deploy keys → Add deploy key** (leave "Allow write access" off).

```bash
sudo -u shop git clone git@github.com:khemkaran14/allproductlisting.git /var/www/shop
cd /var/www/shop
sudo -u shop git checkout claude/sleepy-thompson-yyrb3c   # skip if this code is already on main
sudo -u shop npm ci --omit=dev
```

## 4. Configure

```bash
sudo -u shop cp .env.example .env
openssl rand -hex 32        # copy this for SESSION_SECRET
sudo -u shop nano .env
```

Set at least these values:

```
NODE_ENV=production
PORT=3000
BASE_URL=https://shop.livelifetricks.com
DATA_DIR=/var/lib/shop
ADMIN_PASSWORD=<a long password>
SESSION_SECRET=<the openssl output>
RAZORPAY_KEY_ID=<rzp_test_... first, rzp_live_... later>
RAZORPAY_KEY_SECRET=<...>
RAZORPAY_WEBHOOK_SECRET=<set in step 7>
```

The SMTP settings are optional. Hostinger email works: host `smtp.hostinger.com`, port `465`, your mailbox address and its password.

```bash
chmod 600 .env
```

## 5. Run it as a service (starts on boot, restarts on crash)

```bash
cp deploy/shop.service /etc/systemd/system/shop.service
systemctl daemon-reload
systemctl enable --now shop
systemctl status shop --no-pager
curl http://127.0.0.1:3000/healthz      # → ok
```

To see logs: `journalctl -u shop -f`

## 6. nginx + free SSL

```bash
cp deploy/nginx-shop.conf /etc/nginx/sites-available/shop.livelifetricks.com
ln -s /etc/nginx/sites-available/shop.livelifetricks.com /etc/nginx/sites-enabled/
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx
certbot --nginx -d shop.livelifetricks.com --redirect -m YOUR_EMAIL --agree-tos -n
```

Open https://shop.livelifetricks.com. The certificate renews automatically.

> Log in to `/admin` only **after** HTTPS works: in production the login cookie is HTTPS-only.

## 7. Razorpay webhook

Razorpay Dashboard → **Account & Settings → Webhooks → Add new webhook**:

- URL: `https://shop.livelifetricks.com/api/razorpay/webhook`
- Secret: any long random string. Put the same value in `.env` as `RAZORPAY_WEBHOOK_SECRET`.
- Events: `payment.captured`, `order.paid`

Then `systemctl restart shop`.

Test with `rzp_test_` keys and Razorpay's test card or UPI `success@razorpay`. Switch to live keys when that works.

## 8. Backups (daily, keeps 14 days)

```bash
cp deploy/backup.sh /usr/local/bin/shop-backup
(crontab -l 2>/dev/null; echo "30 2 * * * /usr/local/bin/shop-backup") | crontab -
```

Backups go to `/root/shop-backups/`. Download one now and then with
`scp root@YOUR_VPS_IP:/root/shop-backups/*.tar.gz .`
Hostinger's weekly VPS snapshots are an extra safety net.

## Updating later

```bash
sudo bash /var/www/shop/deploy/update.sh
```

## Troubleshooting

| Symptom | Fix |
|---|---|
| 502 Bad Gateway | The app isn't running: `systemctl status shop`, then `journalctl -u shop -n 50` |
| Admin login bounces back to the login page | You're on `http://`. Use `https://`, or finish step 6 |
| "413 Request Entity Too Large" on upload | Check that `client_max_body_size 500m;` is in the nginx config, then `systemctl reload nginx` |
| certbot fails | DNS isn't pointing at the VPS yet (`dig shop.livelifetricks.com`), or port 80 is blocked by a firewall |
| Payments say "not set up yet" | The Razorpay keys are missing from `.env`. Fix them and `systemctl restart shop` |
