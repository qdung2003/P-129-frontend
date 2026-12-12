import type { ReactNode } from "react";

export type SensorTone = "neutral" | "watch" | "alert" | "unknown";

export function SensorCard({
  label,
  value,
  unit,
  icon,
  tone = "neutral",
  note,
  badge,
}: {
  label: string;
  value: string;
  unit: string;
  icon: ReactNode;
  tone?: SensorTone;
  note?: string;
  badge?: string;
}) {
  return (
    <article className={`sensor-card sensor-card--${tone}`}>
      <div className="sensor-card__head">
        <span className="sensor-card__icon">{icon}</span>
        <span className="sensor-card__label">{label}</span>
        {badge ? <span className="chip chip--muted">{badge}</span> : null}
      </div>
      <p className={value === "—" ? "sensor-card__value is-muted" : "sensor-card__value"}>
        <strong>{value}</strong>
        <span>{unit}</span>
      </p>
      {note ? <p className="sensor-card__note">{note}</p> : null}
    </article>
  );
}
