import { describeApiError, getIncidentHistory } from "../api/client";
import { usePolling } from "../hooks/usePolling";
import { formatDateTime, positionName } from "../lib/format";
import { severityFromIncident } from "../lib/severity";
import { AppLink } from "../router";
import { InlineNotice, LoadingSkeleton } from "./states";

export function ActivityLog() {
  const history = usePolling(
    (signal) => getIncidentHistory({ apartment: "", status: "", from: "", to: "" }, signal, 30),
    15000,
    true,
    25000,
  );
  const events = [...new Map((history.data ?? []).map((item) => [item.su_kien_id, item])).values()]
    .flatMap((item) => {
      const severity = severityFromIncident(item);
      const detectedAt = item.bang_chung?.[0]?.thoi_gian;
      const events = detectedAt ? [{
        key: `${item.su_kien_id}-phat-hien`, id: item.su_kien_id, apartment: item.can_ho,
        at: detectedAt, label: `Phát hiện sự cố mức ${severity.shortLabel.toLowerCase()}`,
      }] : [];
      if (item.quyet_dinh_luc && item.quyet_dinh) {
        events.push({
          key: `${item.su_kien_id}-quyet-dinh`, id: item.su_kien_id, apartment: item.can_ho,
          at: item.quyet_dinh_luc, label: item.quyet_dinh === "approve" ? "Đã duyệt cảnh báo" : "Đã từ chối cảnh báo",
        });
      }
      return events;
    })
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    .slice(0, 5);

  return (
    <section className="panel" aria-labelledby="activity-log-title">
      <div className="panel__head">
        <h2 id="activity-log-title">Nhật ký hoạt động</h2>
        <AppLink href="/lich-su/su-co">Xem lịch sử sự cố</AppLink>
      </div>
      {history.loading ? <LoadingSkeleton label="Đang tải nhật ký" rows={2} /> : null}
      {history.error ? <InlineNotice tone="warning" title="Chưa tải được nhật ký"
        message={describeApiError(history.error).message} actionLabel="Thử lại" onAction={history.refresh} /> : null}
      {events.length ? (
        <ul className="guidance-list">
          {events.map((event) => (
            <li key={event.key}>
              <time dateTime={event.at}>{formatDateTime(event.at)}</time>{" · "}
              <AppLink href={`/canh-bao/${event.id}`}>{positionName(event.apartment)} · {event.label}</AppLink>
            </li>
          ))}
        </ul>
      ) : history.data ? <p className="field-note">Chưa có sự kiện.</p> : null}
    </section>
  );
}
