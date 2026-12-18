"use client";

import { useEffect } from "react";
import { CircleMarker, MapContainer, Polyline, TileLayer, Tooltip, useMap } from "react-leaflet";
import type { LatLngBoundsExpression } from "leaflet";
import type { DroneSnapshot, Hub, Order } from "@/lib/sim";
import { STATE_COLOR, STATE_LABEL } from "@/lib/ui";

interface Props {
  hubs: Hub[];
  drones: DroneSnapshot[];
  open: Order[];
  delivered: Order[];
  t: number;
  selected: string | null;
  onSelect: (id: string | null) => void;
}

/** Keeps the selected drone in view. */
function Follow({ drone }: { drone: DroneSnapshot | undefined }) {
  const map = useMap();
  useEffect(() => {
    if (drone && !map.getBounds().pad(-0.15).contains(drone.pos)) {
      map.panTo(drone.pos, { animate: true });
    }
  }, [drone, map]);
  return null;
}

export default function FleetMap({ hubs, drones, open, delivered, t, selected, onSelect }: Props) {
  // Frame the hubs plus most of their delivery area, on any screen size.
  const lats = hubs.map((h) => h.pos[0]);
  const lngs = hubs.map((h) => h.pos[1]);
  const bounds: LatLngBoundsExpression = [
    [Math.min(...lats) - 0.02, Math.min(...lngs) - 0.025],
    [Math.max(...lats) + 0.02, Math.max(...lngs) + 0.025],
  ];

  return (
    <MapContainer bounds={bounds} zoomSnap={0.25} className="map" scrollWheelZoom>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      {delivered.map((o) => (
        <CircleMarker
          key={`d${o.id}`}
          center={o.dest}
          radius={3}
          pathOptions={{ color: "#1aa37a", fillColor: "#1aa37a", fillOpacity: 0.6, weight: 0 }}
        />
      ))}

      {open.map((o) => {
        const waiting = o.departAt > t;
        const color = waiting ? "#d6483f" : "#2a78d6";
        return (
          <CircleMarker
            key={`o${o.id}`}
            center={o.dest}
            radius={5}
            pathOptions={{ color, fillColor: "#fff", fillOpacity: 1, weight: 2 }}
          >
            <Tooltip>
              Order {o.id} · {waiting ? "waiting for a drone" : `on the way with ${o.droneId}`}
            </Tooltip>
          </CircleMarker>
        );
      })}

      {hubs.map((h) => (
        <CircleMarker
          key={h.id}
          center={h.pos}
          radius={11}
          pathOptions={{ color: "#17202b", fillColor: "#17202b", fillOpacity: 0.85, weight: 2 }}
        >
          <Tooltip permanent direction="top" offset={[0, -10]} className="hub-label">
            {h.name}
          </Tooltip>
        </CircleMarker>
      ))}

      {drones.map((d) =>
        d.target ? (
          <Polyline
            key={`p${d.id}`}
            positions={[d.pos, d.target]}
            pathOptions={{ color: STATE_COLOR[d.state], weight: 2, dashArray: "4 6", opacity: 0.8 }}
          />
        ) : null
      )}

      {drones
        .filter((d) => d.state !== "idle" && d.state !== "charging")
        .map((d) => (
          <CircleMarker
            key={d.id}
            center={d.pos}
            radius={d.id === selected ? 10 : 7}
            eventHandlers={{ click: () => onSelect(d.id === selected ? null : d.id) }}
            pathOptions={{
              color: d.id === selected ? "#17202b" : "#fff",
              fillColor: STATE_COLOR[d.state],
              fillOpacity: 1,
              weight: d.id === selected ? 3 : 2,
            }}
          >
            <Tooltip>
              {d.id} · {STATE_LABEL[d.state]} · {Math.round(d.battery)} %
            </Tooltip>
          </CircleMarker>
        ))}

      <Follow drone={drones.find((d) => d.id === selected)} />
    </MapContainer>
  );
}
