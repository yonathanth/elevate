# Deploying Elevate

One repo, one workflow (`.github/workflows/deploy.yml`): a push to `master` SSHes into the
VPS, pulls into `~/apps/elevate`, and rebuilds whichever apps changed.

| App | pm2 name | Port | Domain |
| --- | --- | --- | --- |
| website | elevate-website | 3100 | elevate.gomoxie.app |
| admin | elevate-admin | 3101 | admin.elevate.gomoxie.app |
| backend | elevate-api | 4100 | api.elevate.gomoxie.app |

Thrive keeps 3000 and 4000; nginx routes each domain to its port.

## One-time setup

1. **DNS.** In the gomoxie.app DNS zone, add three `A` records pointing to the VPS IP:
   `elevate`, `admin.elevate` and `api.elevate`.

2. **GitHub secrets.** In the elevate repo, add `HOST`, `USERNAME`, `PRIVATE_KEY` and
   `SSH_PORT`.

3. **Database.** Create a Postgres database for Elevate (separate from Thrive's):

   ```bash
   sudo -u postgres psql -c "CREATE USER elevate WITH PASSWORD 'choose-a-strong-password';"
   sudo -u postgres psql -c "CREATE DATABASE elevate OWNER elevate;"
   ```

4. **Clone and add env files** on the VPS (git never holds these):

   ```bash
   git clone https://github.com/yonathanth/elevate.git ~/apps/elevate
   cd ~/apps/elevate
   cp backend/.env.example backend/.env
   nano backend/.env
   ```

   In `backend/.env` set at least:

   ```
   DATABASE_URL=postgres://elevate:choose-a-strong-password@localhost:5432/elevate
   PORT=4100
   NODE_ENV=production
   API_KEY_SECRET=<long random string; the desktop app's API key>
   JWT_SECRET=<another long random string>
   CORS_ORIGINS=https://elevate.gomoxie.app,https://admin.elevate.gomoxie.app
   ADMIN_EMAIL=<first admin's email>
   ADMIN_PASSWORD=<temporary; changed at first sign-in>
   APP_TIMEZONE=Africa/Addis_Ababa
   ```

   Generate random strings with `openssl rand -hex 32`. Then the two front ends:

   ```bash
   cat > admin/.env.production <<'EOF'
   NEXT_PUBLIC_API_URL=https://api.elevate.gomoxie.app
   NEXT_PUBLIC_WEBSITE_URL=https://elevate.gomoxie.app
   EOF

   cat > website/.env.production <<'EOF'
   ELEVATE_API_URL=https://api.elevate.gomoxie.app
   NEXT_PUBLIC_ADMIN_URL=https://admin.elevate.gomoxie.app
   EOF
   ```

   `NEXT_PUBLIC_*` values are built into the admin app and website, so rebuild them
   (Actions → Deploy Elevate → Run workflow) after changing those values.

5. **nginx + HTTPS.** `.app` domains only work over HTTPS, so do this before testing:

   ```bash
   sudo cp deploy/nginx-elevate.conf /etc/nginx/sites-available/elevate
   sudo ln -s /etc/nginx/sites-available/elevate /etc/nginx/sites-enabled/
   sudo nginx -t && sudo systemctl reload nginx
   sudo certbot --nginx -d elevate.gomoxie.app -d admin.elevate.gomoxie.app -d api.elevate.gomoxie.app
   ```

6. **First deploy:** push to `master`, or run the workflow by hand.

7. **Desktop app:** point its sync settings at `https://api.elevate.gomoxie.app`, with
   the same `API_KEY_SECRET` as its API key.

Moving to the gym's own domain later: change the DNS, `server_name` lines, certbot
domains and the env URLs above, then run the workflow by hand.
