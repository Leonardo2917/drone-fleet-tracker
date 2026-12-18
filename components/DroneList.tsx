import type { DroneSnapshot, Hub } from "@/lib/sim";
import { STATE_COLOR, STATE_LABEL } from "@/lib/ui";

interface Props {
  drones: DroneSnapshot[];
  hubs: Hub[];
  selected: string | null;
  onSelect: (id: string | null) => void;
}

export default function DroneList({ drones, hubs, selected, onSelect }: Props) {
  return (
    <aside className="panel drone-list">
      <h2>Drones</h2>
      {hubs.map((h) => (
        <div key={h.id} className="hub-group">
          <p className="muted small hub-name">{h.name}</p>
          {drones
            .filter((d) => d.hubId === h.id)
            .map((d) => {
              const low = d.battery < 30;
              return (
                <button
                  key={d.id}
                  className={`drone-row ${d.id === selected ? "selected" : ""}`}
                  onClick={() => onSelect(d.id === selected ? null : d.id)}
                >
                  <span className="dot" style={{ background: STATE_COLOR[d.state] }} />
                  <span className="drone-id">{d.id}</span>
                  <span className="drone-state">
                    {STATE_LABEL[d.state]}
                    {d.orderId && d.state !== "returning" ? ` ${d.orderId}` : ""}
                    {d.eta !== null ? ` · ${Math.ceil(d.eta / 60)} min` : ""}
                  </span>
                  <span className="battery" title={`${Math.round(d.battery)} %`}>
                    <span
                      className="battery-fill"
                      style={{ width: `${d.battery}%`, background: low ? "#d6483f" : "#1aa37a" }}
                    />
                  </span>
                  <span className="battery-pct">{Math.round(d.battery)}%</span>
                </button>
              );
            })}
        </div>
      ))}
    </aside>
  );
}
