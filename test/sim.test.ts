import { test } from "node:test";
import assert from "node:assert/strict";
import { SETTINGS, droneAt, kpisAt, simulate } from "../lib/sim.ts";

const sim = simulate(20261218);

test("same seed gives the same day", () => {
  const again = simulate(20261218);
  assert.equal(again.orders.length, sim.orders.length);
  assert.deepEqual(again.orders[10], sim.orders[10]);
});

test("different seeds give different days", () => {
  assert.notDeepEqual(simulate(1).orders.slice(0, 5), sim.orders.slice(0, 5));
});

test("every drone timeline covers the day without gaps", () => {
  for (const d of sim.drones) {
    assert.equal(d.segments[0].t0, 0);
    for (let i = 1; i < d.segments.length; i++) {
      assert.ok(Math.abs(d.segments[i].t0 - d.segments[i - 1].t1) < 1e-6, `${d.id} gap at ${i}`);
    }
  }
});

test("batteries never drop below the safety reserve", () => {
  for (const d of sim.drones) {
    for (const s of d.segments) {
      assert.ok(s.b1 >= SETTINGS.reservePct - 1e-9, `${d.id} at ${s.t1}: ${s.b1}`);
    }
  }
});

test("every order is delivered after it was created", () => {
  for (const o of sim.orders) {
    assert.ok(o.departAt >= o.createdAt);
    assert.ok(o.deliveredAt > o.departAt);
  }
});

test("at the end of the day everything is delivered and drones are home", () => {
  const t = 24 * 3600 - 1;
  const drones = sim.drones.map((d) => droneAt(d, t));
  const k = kpisAt(sim, t, drones);
  assert.equal(k.delivered, sim.orders.length);
  assert.equal(k.waiting, 0);
  assert.equal(k.inFlight, 0);
});
