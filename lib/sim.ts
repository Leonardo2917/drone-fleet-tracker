/**
 * Deterministic simulation of one day of a drone delivery fleet.
 *
 * Everything is computed up front from a seed: orders arrive following a
 * daily demand curve, a dispatcher assigns each order to the drone of its hub
 * that can leave first (taking battery charging into account), and every
 * drone ends up with a timeline of segments (charging, idle, outbound,
 * drop-off, returning). The UI only has to ask "where is everything at
 * time t?", which makes play, pause, speed changes and scrubbing trivial.
 *
 * Times are seconds since midnight of the simulated day.
 */

export type LatLng = [number, number];
export type DroneState = "idle" | "charging" | "outbound" | "dropoff" | "returning";

export interface Hub {
  id: string;
  name: string;
  pos: LatLng;
}

export interface Order {
  id: string;
  hubId: string;
  dest: LatLng;
  distanceM: number;
  createdAt: number;
  droneId: string;
  departAt: number;
  deliveredAt: number;
}

export interface Segment {
  state: DroneState;
  t0: number;
  t1: number;
  from: LatLng;
  to: LatLng;
  b0: number; // battery % at t0
  b1: number; // battery % at t1
  orderId?: string;
}

export interface Drone {
  id: string;
  hubId: string;
  segments: Segment[];
}

export type EventKind = "order" | "depart" | "deliver" | "late" | "return";

export interface SimEvent {
  t: number;
  kind: EventKind;
  text: string;
}

export interface Simulation {
  seed: number;
  hubs: Hub[];
  drones: Drone[];
  orders: Order[]; // sorted by createdAt
  events: SimEvent[]; // sorted by t
  dayStart: number;
  dayEnd: number;
}

// ------------------------------------------------------------------ settings
export const SETTINGS = {
  center: [40.4168, -3.7038] as LatLng, // Madrid, Spain
  speedMps: 15, // cruise speed (54 km/h)
  dropoffS: 60, // hover time to lower the package
  drainPerS: 100 / (35 * 60), // full battery = 35 min of flight
  chargePerS: 100 / (45 * 60), // 0 -> 100 % in 45 min
  reservePct: 20, // never plan a mission below this
  slaS: 30 * 60, // promise: delivered within 30 min
  minRadiusM: 800,
  maxRadiusM: 5000,
  dronesPerHub: 3,
  openHour: 7,
  closeHour: 21,
  // orders per hour for the whole fleet, from 07:00 to 20:00
  demand: [8, 12, 14, 16, 22, 34, 36, 22, 16, 16, 20, 32, 34, 22],
};

const HUBS: Hub[] = [
  { id: "N", name: "Hub North", pos: [40.4385, -3.7045] },
  { id: "E", name: "Hub East", pos: [40.4185, -3.6705] },
  { id: "S", name: "Hub South", pos: [40.3955, -3.7105] },
];

// ------------------------------------------------------------------ helpers
/** Small, fast, seedable random generator (mulberry32). */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const R = 6371000;
const rad = (d: number) => (d * Math.PI) / 180;

export function distanceM(a: LatLng, b: LatLng): number {
  const dLat = rad(b[0] - a[0]);
  const dLng = rad(b[1] - a[1]);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function offset(p: LatLng, meters: number, bearing: number): LatLng {
  const dLat = (meters * Math.cos(bearing)) / R;
  const dLng = (meters * Math.sin(bearing)) / (R * Math.cos(rad(p[0])));
  return [p[0] + (dLat * 180) / Math.PI, p[1] + (dLng * 180) / Math.PI];
}

export const clock = (t: number, seconds = false) => {
  const s = Math.max(0, Math.floor(t));
  const hh = String(Math.floor(s / 3600) % 24).padStart(2, "0");
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return seconds ? `${hh}:${mm}:${ss}` : `${hh}:${mm}`;
};

/** Seed that changes every day, so each day is a different (but repeatable) scenario. */
export function seedForDate(d: Date): number {
  return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
}

// ------------------------------------------------------------------ simulation
export function simulate(seed: number): Simulation {
  const S = SETTINGS;
  const random = rng(seed);
  const dayStart = S.openHour * 3600;
  const dayEnd = S.closeHour * 3600;

  // 1. Orders: Poisson arrivals hour by hour, destination around a random hub.
  const raw: { createdAt: number; hub: Hub; dest: LatLng; distanceM: number }[] = [];
  S.demand.forEach((perHour, i) => {
    const hourStart = dayStart + i * 3600;
    let t = hourStart;
    for (;;) {
      t += (-Math.log(1 - random()) / perHour) * 3600;
      if (t >= hourStart + 3600) break;
      const hub = HUBS[Math.floor(random() * HUBS.length)];
      // uniform over the ring area between min and max radius
      const r = Math.sqrt(
        S.minRadiusM ** 2 + random() * (S.maxRadiusM ** 2 - S.minRadiusM ** 2)
      );
      const dest = offset(hub.pos, r, random() * 2 * Math.PI);
      raw.push({ createdAt: t, hub, dest, distanceM: distanceM(hub.pos, dest) });
    }
  });
  raw.sort((a, b) => a.createdAt - b.createdAt);

  // 2. Drones start the day fully charged at their hub.
  type Live = Drone & { freeAt: number; battery: number; pos: LatLng };
  const drones: Live[] = HUBS.flatMap((hub) =>
    Array.from({ length: S.dronesPerHub }, (_, i) => ({
      id: `D-${hub.id}${i + 1}`,
      hubId: hub.id,
      segments: [],
      freeAt: 0,
      battery: 100,
      pos: hub.pos,
    }))
  );

  // Time spent at the hub: charging until full, then idle.
  const atHub = (d: Live, until: number) => {
    if (until <= d.freeAt) return;
    let t = d.freeAt;
    let b = d.battery;
    if (b < 100) {
      const full = t + (100 - b) / S.chargePerS;
      const end = Math.min(full, until);
      const b1 = Math.min(100, b + (end - t) * S.chargePerS);
      d.segments.push({ state: "charging", t0: t, t1: end, from: d.pos, to: d.pos, b0: b, b1 });
      t = end;
      b = b1;
    }
    if (t < until) {
      d.segments.push({ state: "idle", t0: t, t1: until, from: d.pos, to: d.pos, b0: b, b1: b });
    }
    d.freeAt = until;
    d.battery = b;
  };

  const batteryAt = (d: Live, t: number) =>
    Math.min(100, d.battery + Math.max(0, t - d.freeAt) * S.chargePerS);

  // 3. Dispatch every order to the drone of its hub that can leave first.
  const orders: Order[] = [];
  const events: SimEvent[] = [];

  raw.forEach((o, i) => {
    const id = `#${String(i + 1).padStart(3, "0")}`;
    const flyS = o.distanceM / S.speedMps;
    const missionS = 2 * flyS + S.dropoffS;
    const needPct = missionS * S.drainPerS + S.reservePct;

    let best: { d: Live; start: number } | null = null;
    for (const d of drones) {
      if (d.hubId !== o.hub.id) continue;
      const ready = Math.max(d.freeAt, o.createdAt);
      const b = batteryAt(d, ready);
      const start = b >= needPct ? ready : ready + (needPct - b) / S.chargePerS;
      if (!best || start < best.start) best = { d, start };
    }
    const { d, start } = best!;

    atHub(d, start);
    const b0 = d.battery;
    const bOut = b0 - flyS * S.drainPerS;
    const bDrop = bOut - S.dropoffS * S.drainPerS;
    const bBack = bDrop - flyS * S.drainPerS;
    const tOut = start + flyS;
    const tDrop = tOut + S.dropoffS;
    const tBack = tDrop + flyS;

    d.segments.push(
      { state: "outbound", t0: start, t1: tOut, from: o.hub.pos, to: o.dest, b0, b1: bOut, orderId: id },
      { state: "dropoff", t0: tOut, t1: tDrop, from: o.dest, to: o.dest, b0: bOut, b1: bDrop, orderId: id },
      { state: "returning", t0: tDrop, t1: tBack, from: o.dest, to: o.hub.pos, b0: bDrop, b1: bBack, orderId: id }
    );
    d.freeAt = tBack;
    d.battery = bBack;

    const deliveredAt = tOut + S.dropoffS / 2;
    const mins = Math.round((deliveredAt - o.createdAt) / 60);
    const late = deliveredAt - o.createdAt > S.slaS;
    orders.push({
      id,
      hubId: o.hub.id,
      dest: o.dest,
      distanceM: o.distanceM,
      createdAt: o.createdAt,
      droneId: d.id,
      departAt: start,
      deliveredAt,
    });
    const km = (o.distanceM / 1000).toFixed(1);
    events.push(
      { t: o.createdAt, kind: "order", text: `Order ${id} received at ${o.hub.name} (${km} km)` },
      { t: start, kind: "depart", text: `${d.id} took off with ${id}` },
      {
        t: deliveredAt,
        kind: late ? "late" : "deliver",
        text: `${id} delivered by ${d.id} in ${mins} min${late ? " (late)" : ""}`,
      },
      { t: tBack, kind: "return", text: `${d.id} back at ${o.hub.name}, battery ${Math.round(bBack)} %` }
    );
  });

  // 4. Close every timeline at midnight.
  const simEnd = 24 * 3600 - 1;
  drones.forEach((d) => atHub(d, simEnd));
  events.sort((a, b) => a.t - b.t);

  return {
    seed,
    hubs: HUBS,
    drones: drones.map(({ id, hubId, segments }) => ({ id, hubId, segments })),
    orders,
    events,
    dayStart,
    dayEnd,
  };
}

// ------------------------------------------------------------------ queries at time t
export interface DroneSnapshot {
  id: string;
  hubId: string;
  state: DroneState;
  pos: LatLng;
  battery: number;
  target: LatLng | null;
  orderId?: string;
  eta: number | null; // seconds until the current flight segment ends
}

function segmentAt(segments: Segment[], t: number): Segment {
  let lo = 0;
  let hi = segments.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (segments[mid].t0 <= t) lo = mid;
    else hi = mid - 1;
  }
  return segments[lo];
}

export function droneAt(d: Drone, t: number): DroneSnapshot {
  const s = segmentAt(d.segments, t);
  const k = s.t1 > s.t0 ? Math.min(1, Math.max(0, (t - s.t0) / (s.t1 - s.t0))) : 1;
  const pos: LatLng = [s.from[0] + (s.to[0] - s.from[0]) * k, s.from[1] + (s.to[1] - s.from[1]) * k];
  const flying = s.state === "outbound" || s.state === "returning";
  return {
    id: d.id,
    hubId: d.hubId,
    state: s.state,
    pos,
    battery: s.b0 + (s.b1 - s.b0) * k,
    target: flying ? s.to : null,
    orderId: s.orderId,
    eta: flying ? Math.max(0, s.t1 - t) : null,
  };
}

export interface Kpis {
  received: number;
  delivered: number;
  onTimePct: number | null;
  avgMin: number | null;
  waiting: number;
  inFlight: number;
}

export function kpisAt(sim: Simulation, t: number, drones: DroneSnapshot[]): Kpis {
  let received = 0;
  let delivered = 0;
  let onTime = 0;
  let total = 0;
  let waiting = 0;
  for (const o of sim.orders) {
    if (o.createdAt > t) break;
    received++;
    if (o.departAt > t) waiting++;
    if (o.deliveredAt <= t) {
      delivered++;
      const dt = o.deliveredAt - o.createdAt;
      total += dt;
      if (dt <= SETTINGS.slaS) onTime++;
    }
  }
  return {
    received,
    delivered,
    onTimePct: delivered ? (onTime / delivered) * 100 : null,
    avgMin: delivered ? total / delivered / 60 : null,
    waiting,
    inFlight: drones.filter((d) => d.state !== "idle" && d.state !== "charging").length,
  };
}

export interface HourStat {
  hour: string;
  onTime: number;
  late: number;
  avgMin: number | null;
}

/** Deliveries per hour (by delivery time), only counting what happened up to t. */
export function hourlyAt(sim: Simulation, t: number): HourStat[] {
  const first = SETTINGS.openHour;
  const last = Math.min(23, Math.floor(t / 3600));
  const rows: (HourStat & { total: number })[] = [];
  for (let h = first; h <= Math.max(first, last); h++) {
    rows.push({ hour: `${String(h).padStart(2, "0")}:00`, onTime: 0, late: 0, avgMin: null, total: 0 });
  }
  for (const o of sim.orders) {
    if (o.deliveredAt > t) continue;
    const idx = Math.floor(o.deliveredAt / 3600) - first;
    const row = rows[idx];
    if (!row) continue;
    const dt = o.deliveredAt - o.createdAt;
    if (dt <= SETTINGS.slaS) row.onTime++;
    else row.late++;
    row.total += dt;
  }
  return rows.map(({ total, ...r }) => {
    const n = r.onTime + r.late;
    return { ...r, avgMin: n ? Math.round((total / n / 60) * 10) / 10 : null };
  });
}

/** Orders created but not delivered yet at time t (shown as pins on the map). */
export function openOrdersAt(sim: Simulation, t: number): Order[] {
  const out: Order[] = [];
  for (const o of sim.orders) {
    if (o.createdAt > t) break;
    if (o.deliveredAt > t) out.push(o);
  }
  return out;
}

export function recentEvents(sim: Simulation, t: number, n = 8): SimEvent[] {
  let lo = 0;
  let hi = sim.events.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (sim.events[mid].t <= t) lo = mid + 1;
    else hi = mid;
  }
  return sim.events.slice(Math.max(0, lo - n), lo).reverse();
}
