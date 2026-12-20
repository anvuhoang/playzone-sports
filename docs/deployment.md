# Deployment: Vercel (web) and Render (API, PostgreSQL)

Both deploy from the GitHub repository. Merge the code you want to publish into the chosen branch first.

## 1. API and database on Render

1. Render dashboard → **New** → **Blueprint** → choose this repository. Render reads `render.yaml`.
2. Fill in the values it asks for:

   | Variable                                                 | Value                                                        |
   | :------------------------------------------------------- | :----------------------------------------------------------- |
   | `CORS_ORIGIN`                                            | The Vercel address, `https://<web>.vercel.app`, no final `/` |
   | `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY` | From my.payos.vn; leave empty to simulate payment            |
   | `PAYOS_RETURN_URL`                                       | `https://<web>.vercel.app/book?payment=success`              |
   | `PAYOS_CANCEL_URL`                                       | `https://<web>.vercel.app/book?payment=cancelled`            |

   If the Vercel address is not known yet, enter a placeholder and change it after step 2.

3. Wait for the deploy, then open `https://<api>.onrender.com/api/v1/health`.
4. Seed the database once, from your machine (the free plan has no shell). Copy the **External Database
   URL** from the database page. In PowerShell, at the repository root:

   ```powershell
   $env:DATABASE_URL="<External Database URL>"
   $env:SEED_PASSWORD="<a strong password of your own>"
   pnpm db:generate
   pnpm db:seed
   ```

   For a demonstration, follow with `pnpm db:demo` in the same terminal, on the day itself: it adds a month
   of bookings, customers at the desk and a tournament for that day. It takes a few minutes online.

   Close that terminal afterwards, so later commands do not run against the online database. Without
   `SEED_PASSWORD` the accounts get the public development password.

## 2. Web on Vercel

1. **Add New** → **Project** → import this repository.
2. Set **Root Directory** to `apps/web`, and keep "Include files outside the root directory" on.
3. Add the environment variable `NEXT_PUBLIC_API_URL` = `https://<api>.onrender.com/api/v1`.
4. Deploy. The value is built into the site: after changing it, redeploy.

If the address differs from the `CORS_ORIGIN` entered on Render, correct it there. Vercel preview
deployments have other addresses, so they cannot call this API.

## 3. After the first deploy

- **PayOS webhook** (only with real keys): register
  `https://<api>.onrender.com/api/v1/payments/payos/webhook` on my.payos.vn.
- **Check `TRUST_PROXY`:** enter a wrong password 11 times until "too many attempts", then try to sign in
  from another network (a phone on mobile data). It must still work. If it is also refused, the API sees
  Render's address instead of the visitor's: raise `TRUST_PROXY` by one.

## Limits of the free plans

- The API sleeps after 15 minutes without traffic; the next request takes about a minute. Open the site
  a few minutes before a demonstration.
- A free Render database **expires 30 days after it is created** and is deleted 14 days later, with no
  backups. Create it close to when you need it, or upgrade it.
- With empty PayOS keys, any member can confirm a booking without paying.
