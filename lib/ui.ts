import type { DroneState, EventKind } from "./sim";

export const STATE_COLOR: Record<DroneState, string> = {
  idle: "#8b97a7",
  charging: "#e08a00",
  outbound: "#2a78d6",
  dropoff: "#a64fd6",
  returning: "#1aa37a",
};

export const STATE_LABEL: Record<DroneState, string> = {
  idle: "Ready",
  charging: "Charging",
  outbound: "Flying",
  dropoff: "Dropping off",
  returning: "Returning",
};

export const EVENT_COLOR: Record<EventKind, string> = {
  order: "#8b97a7",
  depart: "#2a78d6",
  deliver: "#1aa37a",
  late: "#d6483f",
  return: "#e08a00",
};
