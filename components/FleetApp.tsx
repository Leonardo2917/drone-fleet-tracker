"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import {
  clock,
  droneAt,
  hourlyAt,
  kpisAt,
  openOrdersAt,
  recentEvents,
  seedForDate,
  simulate,
  type Simulation,
} from "@/lib/sim";
import Controls from "./Controls";
import DroneList from "./DroneList";
import EventFeed from "./EventFeed";
import HourlyChart from "./HourlyChart";

// Leaflet touches `window`, so the map only loads in the browser.
const FleetMap = dynamic(() => import("./FleetMap"), {
  ssr: false,
  loading: () => <div className="map-placeholder">Loading map…</div>,
});

const DAY_END = 24 * 3600 - 1;
const TICK_MS = 100;

const nowOfDay = () => {
  const d = new Date();
  return d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds();
};

export default function FleetApp() {
  const [sim, setSim] = useState<Simulation | null>(null);
  const [t, setT] = useState(12 * 3600);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(30);
  const [selected, setSelected] = useState<string | null>(null);

  // Build the day's scenario once, in the browser (seed from ?seed= or today's date).
  useEffect(() => {
    const param = Number(new URLSearchParams(window.location.search).get("seed"));
    const s = simulate(Number.isFinite(param) && param > 0 ? param : seedForDate(new Date()));
    const now = nowOfDay();
    setT(now >= s.dayStart && now <= 23 * 3600 ? now : 12 * 3600);
    setSim(s);
  }, []);

  // Simulation clock.
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      setT((prev) => {
        const next = prev + (speed * TICK_MS) / 1000;
        if (next >= DAY_END) {
          setPlaying(false);
          return DAY_END;
        }
        return next;
      });
    }, TICK_MS);
    return () => clearInterval(id);
  }, [playing, speed]);

  const drones = useMemo(() => (sim ? sim.drones.map((d) => droneAt(d, t)) : []), [sim, t]);
  const kpis = useMemo(() => (sim ? kpisAt(sim, t, drones) : null), [sim, t, drones]);
  const open = useMemo(() => (sim ? openOrdersAt(sim, t) : []), [sim, t]);
  const recentDelivered = useMemo(
    () => (sim ? sim.orders.filter((o) => o.deliveredAt <= t && o.deliveredAt > t - 20 * 60) : []),
    [sim, t]
  );
  const events = useMemo(() => (sim ? recentEvents(sim, t, 10) : []), [sim, t]);
  // Charts only need to refresh once per simulated minute.
  const minute = Math.floor(t / 60);
  const hourly = useMemo(() => (sim ? hourlyAt(sim, minute * 60) : []), [sim, minute]);

  if (!sim || !kpis) return <main className="page loading">Preparing today&apos;s fleet…</main>;

  return (
    <main className="page">
      <header className="header">
        <div>
          <h1>Drone Fleet Tracker</h1>
          <p className="muted">
            Simulated delivery fleet · 3 hubs · {sim.drones.length} drones · scenario #{sim.seed}
          </p>
        </div>
        <div className="clock">{clock(t, true)}</div>
      </header>

      <Controls
        t={t}
        min={sim.dayStart - 1800}
        max={DAY_END}
        playing={playing}
        speed={speed}
        onTime={setT}
        onPlaying={setPlaying}
        onSpeed={setSpeed}
        onLive={() => {
          setT(nowOfDay());
          setSpeed(1);
          setPlaying(true);
        }}
      />

      <section className="kpis">
        <Kpi label="Orders received" value={kpis.received} />
        <Kpi label="Delivered" value={kpis.delivered} />
        <Kpi
          label="On time (≤ 30 min)"
          value={kpis.onTimePct === null ? "–" : `${kpis.onTimePct.toFixed(0)} %`}
          tone={kpis.onTimePct !== null && kpis.onTimePct < 90 ? "bad" : "ok"}
        />
        <Kpi label="Avg delivery" value={kpis.avgMin === null ? "–" : `${kpis.avgMin.toFixed(1)} min`} />
        <Kpi label="Waiting for a drone" value={kpis.waiting} tone={kpis.waiting > 3 ? "bad" : undefined} />
        <Kpi label="Drones flying" value={`${kpis.inFlight}/${drones.length}`} />
      </section>

      <section className="main-grid">
        <div className="map-wrap">
          <FleetMap
            hubs={sim.hubs}
            drones={drones}
            open={open}
            delivered={recentDelivered}
            t={t}
            selected={selected}
            onSelect={setSelected}
          />
        </div>
        <DroneList drones={drones} hubs={sim.hubs} selected={selected} onSelect={setSelected} />
      </section>

      <section className="bottom-grid">
        <div className="panel">
          <h2>Deliveries per hour</h2>
          <HourlyChart data={hourly} />
        </div>
        <EventFeed events={events} />
      </section>

      <footer className="muted small footer">
        All data is simulated: no real company, drones or customers. Add <code>?seed=123</code> to the
        URL to replay a different day.
      </footer>
    </main>
  );
}

function Kpi({ label, value, tone }: { label: string; value: string | number; tone?: "ok" | "bad" }) {
  return (
    <div className="kpi">
      <span className={`kpi-value ${tone ?? ""}`}>{value}</span>
      <span className="muted small">{label}</span>
    </div>
  );
}
