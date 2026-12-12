import type { ReactNode } from "react";
import {
  AlertTriangleIcon,
  InfoIcon,
  LockIcon,
  RefreshIcon,
  ShieldIcon,
} from "./icons";

export function LoadingSkeleton({
  label = "Đang tải dữ liệu",
  rows = 3,
}: {
  label?: string;
  rows?: number;
}) {
  return (
    <div className="skeleton" aria-busy="true" aria-label={label}>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="skeleton__row" />
      ))}
    </div>
  );
}

export function ErrorState({
  title,
  message,
  onRetry,
  extra,
}: {
  title: string;
  message: string;
  onRetry?: () => void;
  extra?: ReactNode;
}) {
  return (
    <section className="state-card state-card--error" role="alert">
      <span className="state-card__icon">
        <AlertTriangleIcon size={26} />
      </span>
      <div className="state-card__body">
        <h2>{title}</h2>
        <p>{message}</p>
        {extra}
      </div>
      {onRetry ? (
        <button type="button" className="btn btn--secondary" onClick={onRetry}>
          <RefreshIcon size={16} />
          Thử lại
        </button>
      ) : null}
    </section>
  );
}

export function InlineNotice({
  tone = "info",
  title,
  message,
  actionLabel,
  onAction,
}: {
  tone?: "info" | "warning" | "error" | "success";
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const Icon = tone === "success" ? ShieldIcon : tone === "info" ? InfoIcon : AlertTriangleIcon;
  return (
    <section className={`inline-notice inline-notice--${tone}`} role="status">
      <span className="inline-notice__icon">
        <Icon size={18} />
      </span>
      <div>
        <strong>{title}</strong>
        {message ? <p>{message}</p> : null}
      </div>
      {actionLabel && onAction ? (
        <button type="button" className="btn btn--ghost btn--sm" onClick={onAction}>
          {actionLabel}
        </button>
      ) : null}
    </section>
  );
}

export function EmptyState({
  title,
  message,
  icon,
  action,
}: {
  title: string;
  message: string;
  icon?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="state-card state-card--empty">
      <span className="state-card__icon">{icon ?? <ShieldIcon size={26} />}</span>
      <div className="state-card__body">
        <h2>{title}</h2>
        <p>{message}</p>
      </div>
      {action}
    </section>
  );
}

export function AccessDenied({
  title = "Bạn không có quyền xem nội dung này",
  message = "Vai trò hiện tại chỉ được xem dữ liệu căn hộ của mình.",
}: {
  title?: string;
  message?: string;
}) {
  return (
    <section className="state-card state-card--denied" role="alert">
      <span className="state-card__icon">
        <LockIcon size={26} />
      </span>
      <div className="state-card__body">
        <h2>{title}</h2>
        <p>{message}</p>
        <p className="state-card__hint">
          Lưu ý: backend hiện chưa có auth/RBAC; đây chỉ là giới hạn hiển thị ở
          frontend, không phải kiểm soát truy cập thật.
        </p>
      </div>
    </section>
  );
}
