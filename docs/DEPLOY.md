# Deploy the API to Render

This guide deploys the NestJS API from `api/Dockerfile` as a Render Free web service.
Render's Free service sleeps after 15 minutes without inbound traffic; its first request
after sleeping can take about a minute. Its local filesystem is ephemeral, so persistent
audio belongs in S3-compatible storage and relational data belongs in Neon.

## Create the web service

1. In the Render Dashboard, choose **New > Web Service** and connect this repository.
2. Select the branch to deploy.
3. Configure the service:
   - **Language/runtime:** Docker
   - **Root Directory:** `api`
   - **Dockerfile Path:** `Dockerfile` (relative to the root directory)
   - **Docker Build Context:** `.` (relative to the root directory)
   - **Docker Command:** leave unset so the `CMD` in the Dockerfile is used
   - **Instance Type:** Free
4. Save the service settings and deploy. The container listens on `0.0.0.0` and uses Render's
   supplied `PORT`; do not set a separate port value.
5. In **Settings > Health Checks**, set the health check path to `/health/live`.
   This endpoint does not require the database to be available.

Render terminates inbound TLS and forwards requests to the web service. Use the HTTPS
`onrender.com` service URL for clients and smoke tests. The API trusts exactly one
forwarding hop (`trust proxy: 1`) to derive the client IP from the proxy headers without
trusting an arbitrary forwarded chain. This assumes requests reach the service through
Render's web-service proxy only; revisit the hop count if you add another proxy or CDN.
See Render's [web-service networking documentation](https://render.com/docs/web-services)
and Express's [proxy trust guidance](https://expressjs.com/en/guide/behind-proxies.html).

## Environment variables

Add values in the service's **Environment** page. This guide lists variable names only;
enter secret values directly in Render and never commit them.

Required at runtime:

- `NODE_ENV`
- `DATABASE_URL` (Neon's pooled connection)
- `DATABASE_SSL`
- `JWT_SECRET`

Render supplies `PORT`; do not add or override it unless you intentionally change the
container's listening port.

Optional:

- `JWT_EXPIRES_IN_SECONDS`
- `CORS_ORIGINS` (comma-separated browser origins; omit to keep CORS disabled)
- `S3_ENDPOINT`
- `S3_REGION`
- `S3_BUCKET`
- `S3_ACCESS_KEY_ID`
- `S3_SECRET_ACCESS_KEY`
- `S3_FORCE_PATH_STYLE`
- `UPLOAD_URL_EXPIRES_SECONDS`
- `DOWNLOAD_URL_EXPIRES_SECONDS`
- `STORAGE_PUBLIC_BASE_URL`

The storage credentials/settings are optional as a group: either omit all of
`S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, and `S3_SECRET_ACCESS_KEY`, or set all four.
`S3_REGION` and `S3_FORCE_PATH_STYLE` can be omitted to use the application defaults.
`DATABASE_URL_UNPOOLED` is for migration commands and does not need to be set on the
running web service.

## Run Neon migrations

Run migrations from a trusted local machine, not as part of the web service's startup
command. Set `DATABASE_URL_UNPOOLED` in the local process environment to Neon's direct,
unpooled connection string. Do not put that value in source control or a command that will
be saved in shell history. The migration data source prefers `DATABASE_URL_UNPOOLED` over
`DATABASE_URL`.

From the repository's `api/` directory, inspect pending migrations and apply them:

```powershell
npm run migration:show
npm run migration:run
```

Confirm both commands exit successfully before deploying code that depends on the schema.
Do not use the pooled `DATABASE_URL` for migration commands.

## Roll back

### Application

1. Open the service's **Deploys** page in the Render Dashboard.
2. Find the last successful deploy to restore and click **Rollback**.
3. Confirm **Rollback to this deploy**.

Render rollback reuses the selected deploy's artifact and service configuration for that
rollback; it does not undo Neon schema changes. A successful rollback disables automatic
deploys. Re-enable automatic deploys from **Settings** after the issue is resolved and the
saved configuration is correct.

### Database

Rolling back the application does not roll back migrations. Prefer a forward migration if
the schema change may have removed or transformed data. If the most recent migration has a
safe, reviewed `down` operation, set `DATABASE_URL_UNPOOLED` in the local environment and
run this from `api/`:

```powershell
npm run migration:revert
```

This reverts only the most recently applied migration. Verify compatibility before running
it; do not assume an application rollback makes a database rollback safe.

## Read logs

- For build and deploy output, open the service's **Deploys** page and select the deploy.
- For running-process output, open the service's **Logs** page. Search and filter by time,
  level, or text.

Free services provide application logs; Render's per-request HTTP log explorer is limited
to Pro workspaces and above. API application logs must never contain authorization tokens,
passwords, request bodies, or signed storage URLs.

Login rate-limit counters are held in process memory. They reset when Render restarts or
spins down the Free service; they are not a persistent account lockout.

After deployment, run `node scripts/smoke.mjs` from `api/` with `SMOKE_BASE_URL` set to the
HTTPS service URL and `SMOKE_EMAIL` / `SMOKE_PASSWORD` set in the local process environment.
Enable `SMOKE_UPLOADS` when S3-compatible storage is configured to exercise upload and
publication flows. The rate-limit check uses randomized invalid email addresses so it
doesn't consume the test account's email bucket.
