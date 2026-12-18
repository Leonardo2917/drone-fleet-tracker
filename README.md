# Drone Fleet Tracker

Live map, replay and daily metrics for a simulated drone delivery fleet. Built with Next.js, React, Leaflet and Recharts, and deployed as a static site.

[Versión en español](README.es.md) · **Live demo:** `https://leonardo2917.github.io/drone-fleet-tracker/`

<!-- Add a screenshot: save it as docs/screenshot.png and uncomment the next line -->
<!-- ![Drone Fleet Tracker](docs/screenshot.png) -->

## What it does

- **Live map:** 9 drones fly from 3 hubs to customers and back. Each drone is colored by state (flying, dropping off, returning) with a dashed line to its target. Open orders are red while they wait for a drone and blue while one is on the way. Recent deliveries show as green dots.
- **Time controls:** play, pause, speeds from 1× to 600×, a slider to jump to any time of the day, and a **Live** button that syncs with the real clock.
- **Operational KPIs:** orders received, delivered, % on time (30-minute promise), average delivery time, orders waiting for a drone, and drones in the air.
- **Drone list:** state, current order, ETA and battery for each drone. Click a drone to highlight it and keep it on screen.
- **Charts:** deliveries per hour (on time vs. late) and average delivery time against the 30-minute target.
- **Event feed:** orders received, take-offs, deliveries (late ones in red) and returns.
- Responsive (desktop and mobile), with light and dark mode.

## How the simulation works

The whole day is computed up front from a seed (`lib/sim.ts`), so the UI only asks *"where is everything at time t?"*. That makes play, pause, speed changes and scrubbing instant and always consistent.

1. **Demand:** orders arrive as a Poisson process that follows a daily curve with lunch and dinner peaks. Destinations are 0.8 to 5 km from a hub.
2. **Dispatch:** each order goes to the drone of its hub that can take off first. A drone only takes off with enough battery for the round trip plus a 20 % reserve; otherwise it charges first.
3. **Flight model:** cruise at 15 m/s, 60 s hover to drop the package, 35 min of flight per battery, 45 min for a full charge.
4. **Result:** each drone gets a timeline of segments (charging, ready, flying, drop-off, returning). Positions and battery are interpolated inside each segment.

Peaks create queues and late deliveries, which is exactly what an operations dashboard should surface. Each calendar day produces a different scenario; add `?seed=123` to the URL to replay a specific one.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # simulation tests
npm run build      # static site in ./out
```

## Deploy (free)

**GitHub Pages:** push to `main`, then in the repo go to *Settings > Pages > Source* and choose **GitHub Actions**. The included workflow runs the tests, builds and publishes the site.

**Vercel or Netlify:** import the repo; no configuration needed.

## Project structure

```
lib/sim.ts               Simulation engine and time queries (pure TypeScript, no UI)
lib/ui.ts                Colors and labels
components/FleetApp.tsx  Clock, state and layout
components/FleetMap.tsx  Leaflet map (loaded only in the browser)
components/*.tsx         Controls, drone list, chart, event feed
test/sim.test.ts         Determinism, battery and timeline integrity tests
```

## Tech stack

Next.js (static export) · React · TypeScript · Leaflet / react-leaflet · OpenStreetMap · Recharts · Node test runner · GitHub Actions / Pages

All data is simulated: no real company, drones or customers. Map data © OpenStreetMap contributors.

## License

MIT
