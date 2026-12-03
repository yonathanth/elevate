# Deploying Elevate

One repo, one workflow (`.github/workflows/deploy.yml`): a push to `master` SSHes into the
VPS, pulls into `~/apps/elevate`, and rebuilds whichever apps changed.

| App | pm2 name | Port | Domain |
| --- | --- | --- | --- |
| website | elevate-website | 3100 | elevateplc.com (www redirects here) |
| admin | elevate-admin | 3101 | admin.elevateplc.com |
| backend | elevate-api | 4100 | api.elevateplc.com |

Thrive keeps 3000 and 4000; nginx routes each domain to its port.

## One-time setup

1. **DNS.** At the elevateplc.com registrar, add `A` records pointing to the VPS IP for
   `@` (the bare domain), `www`, `admin` and `api`.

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
   CORS_ORIGINS=https://elevateplc.com,https://www.elevateplc.com,https://admin.elevateplc.com
   ADMIN_EMAIL=<first admin's email>
   ADMIN_PASSWORD=<temporary; changed at first sign-in>
   APP_TIMEZONE=Africa/Addis_Ababa
   ```

   Generate random strings with `openssl rand -hex 32`. Then the two front ends:

   ```bash
   cat > admin/.env.production <<'EOF'
   NEXT_PUBLIC_API_URL=https://api.elevateplc.com
   NEXT_PUBLIC_WEBSITE_URL=https://elevateplc.com
   EOF

   cat > website/.env.production <<'EOF'
   ELEVATE_API_URL=https://api.elevateplc.com
   NEXT_PUBLIC_ADMIN_URL=https://admin.elevateplc.com
   EOF
   ```

   `NEXT_PUBLIC_*` values are built into the admin app and website, so rebuild them
   (Actions → Deploy Elevate → Run workflow) after changing those values.

5. **nginx + HTTPS.** Once DNS points at the VPS:

   ```bash
   sudo cp deploy/nginx-elevate.conf /etc/nginx/sites-available/elevate
   sudo ln -s /etc/nginx/sites-available/elevate /etc/nginx/sites-enabled/
   sudo nginx -t && sudo systemctl reload nginx
   sudo certbot --nginx -d elevateplc.com -d www.elevateplc.com -d admin.elevateplc.com -d api.elevateplc.com
   ```

6. **First deploy:** push to `master`, or run the workflow by hand.

7. **Desktop app:** point its sync settings at `https://api.elevateplc.com`, with the same
   `API_KEY_SECRET` as its API key.

## Moving from elevate.gomoxie.app to elevateplc.com

For a VPS already running on the old addresses:

1. Add the DNS records from step 1 and wait until `elevateplc.com` resolves to the VPS
   (`nslookup elevateplc.com`).
2. On the VPS, pull and install the new nginx config, then get certificates for the new
   names (the old names keep the certificates they have):

   ```bash
   cd ~/apps/elevate && git pull
   sudo cp deploy/nginx-elevate.conf /etc/nginx/sites-available/elevate
   sudo nginx -t && sudo systemctl reload nginx
   sudo certbot --nginx -d elevateplc.com -d www.elevateplc.com -d admin.elevateplc.com -d api.elevateplc.com
   ```

3. Update the URLs in `backend/.env` (`CORS_ORIGINS`), `admin/.env.production` and
   `website/.env.production` as in step 4, then `pm2 restart elevate-api --update-env` and
   rebuild the front ends (Actions → Deploy Elevate → Run workflow).
4. Change the desktop app's sync address to `https://api.elevateplc.com`.

Meanwhile the old website and admin addresses redirect to the new ones, and the old API
address keeps serving so desktop sync never breaks. When every desktop uses the new API,
remove the gomoxie names from `nginx-elevate.conf`.
