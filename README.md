# SIFAT GLORY — Private Dashboard

A single-user private dashboard starter for Railway. It includes secure environment-variable login, manual UID reference records, status cards, and informational proxy/HUD panels.

## Included / not included
- Included: private login, manual UID labels, UID and notes CRUD, responsive dashboard.
- Not included: guest-account generation, game automation, credential collection, proxy routing, game API integration, or Android system-wide floating overlay.
- Never store account passwords or access tokens in this dashboard.

## Deploy to Railway
1. Create a new **private GitHub repository** and upload the contents of this folder (not the ZIP itself).
2. In Railway, create a new project → Deploy from GitHub Repo → select `SIFAT GLORY`.
3. In the Railway service Variables, add:
   - `ADMIN_USERNAME` = a username you choose (default is `sifat`)
   - `ADMIN_PASSWORD` = a unique strong password of at least 12 characters
   - `SESSION_SECRET` = a random secret of at least 32 characters
   - `NODE_ENV` = `production`
   - `DATA_DIR` = `/data`
4. Add a Railway **Volume** to the service and mount it at `/data`. This keeps saved UID records across redeploys/restarts.
5. Deploy. Open the generated Railway domain.

## Generate a session secret
Use a password manager's random generator, or run `openssl rand -hex 32` on a trusted computer. Do not reuse your login password.

## Notes
- Registration is disabled; only the environment-variable account can log in.
- Login sessions last up to 12 hours.
- Use HTTPS via the Railway generated domain.
- This is a starter project. Test your deployment and keep your secrets private.
