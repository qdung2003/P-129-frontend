import type { ReactNode } from "react";
import { formatDateTime } from "../lib/format";
import type { SeverityInfo } from "../lib/severity";
import { AlertTriangleIcon, CheckIcon, InfoIcon } from "./icons";

export function StatusBanner({
  severity,
  title,
  description,
  updatedAt,
  right,
}: {
  severity: SeverityInfo;
  title: string;
  description: string;
  updatedAt?: string | null;
  right?: ReactNode;
}) {
  const Icon =
    severity.tone === "safe"
      ? CheckIcon
      : severity.tone === "alert"
        ? AlertTriangleIcon
        : InfoIcon;

  return (
    <section
      className={`status-banner status-banner--${severity.tone} severity--${severity.key}`}
      aria-label="Trạng thái tổng quan"
    >
      <span className="status-banner__icon">
        <Icon size={28} />
      </span>
      <div className="status-banner__body">
        <p className="eyebrow">{severity.label}</p>
        <h2>{title}</h2>
        <p className="status-banner__description">{description}</p>
      </div>
      <div className="status-banner__meta">
        <span className="meta-label">Cập nhật</span>
        <strong>{formatDateTime(updatedAt)}</strong>
        {severity.inferred ? (
          <span className="status-banner__hint">Mức tạm tính từ ngưỡng cố định</span>
        ) : null}
        {right}
      </div>
    </section>
  );
}
