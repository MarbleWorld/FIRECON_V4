# FIRECON V4 | Public explorer

Public GitHub Pages frontend with no visitor login. A separate Cloudflare Worker supplies a read-only catalog and bounded raster byte ranges. No account information, sharing URL, or access credentials are embedded in the public frontend. V3 remains usable for authenticated tests; keep it separately until V4 succeeds.

## Status and limits

The previous browser-based delegated Graph tests succeeded for two private rasters. V4's server-side authentication is a different permission model and has NOT been verified against your account. The worker and browser JavaScript passed syntax checks; worker tests use mocked data providers, not real cloud requests. Actual map rendering, throughput, projection, and internal TIFF organization still require live testing. Graph `contentStream` is a beta endpoint; restricted permissions may not be accepted by this endpoint. Do not request organization-wide file access just to make a public map work.

An anonymous folder sharing link is not a Graph API credential. Keep it private; it is not required by this implementation. Confirm you are permitted to publish the rasters before deploying: every visitor will be able to read the bytes of the allowlisted files. Range limits and CORS do not prevent someone reconstructing an entire public raster. Add operational rate limiting, cost monitoring and suitable cache controls before broad promotion.

## Option A: use existing OneDrive data (requires administrator authorization)

1. Ask your Microsoft 365 administrator for an application identity using application (not delegated) read access scoped only to the FIRECON folder or dedicated publishing site. Ask them to validate that the selected permission works with both folder listing and `GET /beta/drives/{drive-id}/items/{item-id}/contentStream`. Microsoft documents `Files.Read.All` for the endpoint, but this is organization-wide and is not an appropriate default for this app. Do not embed credentials or tokens in GitHub. The existing SPA sign-in registration need not be changed for V3.
2. Obtain the authorized backend identity's tenant ID, client ID and secret, plus the drive and folder IDs, privately. The administrator can resolve these. The Worker uses client credentials to request an app-only token.
3. Deploy the backend via Cloudflare Workers. With Node/npm installed, open a terminal in `backend`, run `npx wrangler login`, then `npx wrangler deploy`. Set the following secrets using `npx wrangler secret put NAME` for each name (paste the corresponding value at the private prompt): `TENANT_ID`, `CLIENT_ID`, `CLIENT_SECRET`, `DRIVE_ID`, `FOLDER_ID`. Keep `MODE = "graph"` in wrangler.toml. Do not commit secret values. The service will remain unavailable until configured and authorized.
4. Test the catalog and partial download before publishing the frontend (see below). If the Graph endpoint rejects least-privilege access or the administrator cannot approve this use, use Option B instead.

References: https://learn.microsoft.com/graph/api/driveitem-get-contentstream?view=graph-rest-beta ; https://learn.microsoft.com/graph/permissions-selected-overview ; https://learn.microsoft.com/graph/api/shares-get

## Option B: no Microsoft admin permission needed (separate public-data bucket)

Use Cloudflare R2 to store copies of just the rasters intended for publication. This avoids Microsoft authentication entirely, but involves separate storage and possible costs. The bucket can remain private; the Worker reads it through a binding.

1. Create an R2 bucket named `firecon-rasters` in your Cloudflare account and upload the two TIFFs under the prefix `rasters/`. Use the R2 upload interface or an S3-compatible client supporting multipart upload for large files. Do not put unrelated files there.
2. In `backend/wrangler.toml`, change `MODE = "graph"` to `MODE = "r2"` and uncomment the `[[r2_buckets]]`, `binding`, and `bucket_name` lines. From the backend directory, run `npx wrangler login` and `npx wrangler deploy`. No Microsoft credentials are required.
3. Future rasters uploaded under `rasters/` appear automatically. A OneDrive-to-R2 synchronization process is not included. If you want to keep producing files in OneDrive, copy the public files to R2 using a separate authorized sync job or upload workflow.

## Connect the public map (both options)

1. Copy the deployed Worker HTTPS origin into `docs/config.js`, for example `window.FIRECON_API = 'https://YOUR-WORKER.workers.dev';` (replace the example with your real origin). The origin is public, not a secret.
2. Test `https://YOUR-WORKER.workers.dev/api/rasters`. It must return the two raster names, sizes and version keys, not internal IDs or credentials. Use the following PowerShell commands, replacing the example origin:

```powershell
$api = 'https://YOUR-WORKER.workers.dev'
$x = (Invoke-RestMethod "$api/api/rasters").rasters[0]
$url = "$api/api/rasters/$($x.id)?v=$($x.eTag)"
curl.exe -sS -D - -H 'Range: bytes=0-32767' --max-filesize 32768 -o range.bin "$url"
(Get-Item range.bin).Length
```

Expect status 206, Content-Range matching the requested bytes, and file length 32768. An ordinary GET without a Range header should return 416.
3. Replace both `docs/index.html` and `docs/config.js` in the existing FIRECON GitHub repository. Keep `backend` out of the published `/docs` directory. Wait for GitHub Pages to deploy, then open the site in a private browser window.
4. The newest raster should load automatically. Run the built-in 64 KiB test, inspect the raster dimensions/tiling/overviews, and try pan, zoom, date switching, color scale and opacity. Verify no login is requested.

## Automatic updates and renderer

The catalog only publishes direct children matching `Firecon_Westwide_YYYYMMDD.tif` (or `.tiff`), with date validation in the frontend. The Worker refreshes its catalog after 60 seconds; the viewer checks every five minutes while open, and when reopened or focused. Follow newest is on by default. No data is downloaded for an unselected raster. The initial color range 0–100 is provisional and should be adjusted to known band units. Large rasters without overviews may be restricted to local zoom or require COG conversion. No data is modified by this app.

The frontend has a configurable per-load byte budget (default 128 MiB), bounded parallel requests, a local range cache and HTTP 206 validation. The backend limits ranges to 16 MiB and denies unknown names or unversioned file access. Basemap/CDN traffic is not part of the raster budget. The public viewer excludes supporting documents by design to avoid disclosing unrelated files.

## Local checks

`node backend/test.mjs` and `node backend/test-graph.mjs` from the project root (Node 22+). These test mocked R2 and Graph access respectively, not cloud connectivity or real browser rendering.
