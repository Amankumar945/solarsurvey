# Solar Survey

Simple solar survey form with admin panel, real-time updates, image upload, and location capture.

## Features
- Public form: name, mobile (optional, 10 digits if provided), address, installed status, kW, monthly bill, interest
- Image upload for site photo
- Geolocation capture (lat/lng)
- Admin login and dashboard
  - Today + all-time totals
  - Filters: name and date range (from/to)
  - Real-time updates via Socket.IO
  - Map: Google Maps if key present, otherwise Leaflet + OpenStreetMap (no key needed)
  - Per-entry modal: view location + open in Google Maps
  - Export CSV and PDF (includes latitude/longitude)

## Local Setup
```bash
npm install
# optional for Google Maps tiles
# PowerShell on Windows
$env:GOOGLE_MAPS_API_KEY="YOUR_KEY"; npm start
# or without key (falls back to OpenStreetMap)
npm start
```

Open:
- Form: http://localhost:3000/
- Admin: http://localhost:3000/admin (admin / admin123)
- Dashboard: http://localhost:3000/dashboard

## Environment Variables
- GOOGLE_MAPS_API_KEY (optional): Maps tiles (Google). If omitted, OSM is used.
- SESSION_SECRET (recommended): Session signing secret.
- API_BASE_URL (optional): When hosting frontend separately, set to Node app URL.
- SOCKET_URL (optional): Socket.IO endpoint URL.

## Deploy (Node-compatible hosting)
1. Set env vars in your host (cPanel Node app or VPS):
   - SESSION_SECRET, GOOGLE_MAPS_API_KEY (optional), API_BASE_URL, SOCKET_URL
2. Run `npm install`, then start `server.js` with your platform tools.
3. Ensure `uploads/` is writable.

## Notes
- Datastore uses NeDB file DB (admins.db, surveys.db). These are git-ignored.
- Images saved to `uploads/` (git-ignored).
