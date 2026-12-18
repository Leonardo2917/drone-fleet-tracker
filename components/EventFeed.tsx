import { clock, type SimEvent } from "@/lib/sim";
import { EVENT_COLOR } from "@/lib/ui";

export default function EventFeed({ events }: { events: SimEvent[] }) {
  return (
    <div className="panel">
      <h2>Live events</h2>
      {events.length === 0 && <p className="muted">Nothing yet. Orders start at 07:00.</p>}
      <ul className="events">
        {events.map((e, i) => (
          <li key={`${e.t}-${i}`}>
            <span className="event-time">{clock(e.t, true)}</span>
            <span className="dot" style={{ background: EVENT_COLOR[e.kind] }} />
            <span>{e.text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
