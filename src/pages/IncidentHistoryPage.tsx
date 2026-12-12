import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  describeApiError,
  getIncidentHistory,
  getReconciliationIncidents,
  INCIDENT_HISTORY_LIMIT,
  type IncidentHistoryFilters,
} from "../api/client";
import type { IncidentHistoryItem, IncidentStatus } from "../api/types";
import { ActionList, AnalysisCard, AutoActions, EvidenceTable } from "../components/incident";
import { AccessDenied, EmptyState, ErrorState, InlineNotice, LoadingSkeleton } from "../components/states";
import { usePolling } from "../hooks/usePolling";
import { formatDateTime, formatProposals, positionName } from "../lib/format";
import { incidentReason } from "../lib/incidentReason";
import { severityFromIncident } from "../lib/severity";
import { AppLink } from "../router";
import { useRole } from "../state/role";

const INITIAL_FILTERS: IncidentHistoryFilters = {
  apartment: "", status: "", from: "", to: "",
};

const STATUS: Record<IncidentStatus, { label: string; tone: string }> = {
  cho_phe_duyet: { label: "Chờ duyệt", tone: "watch" },
  da_duyet: { label: "Đã duyệt", tone: "safe" },
  tu_choi: { label: "Đã từ chối", tone: "unknown" },
};

function executionLabel(incident: IncidentHistoryItem): string {
  if (incident.ket_qua_thuc_thi === "da_thuc_thi") return "Đã thực thi (mô phỏng)";
  if (incident.ket_qua_thuc_thi === "bo_qua") return "Bỏ qua thực thi";
  if (incident.quyet_dinh === "reject") return "Không thực thi";
  if (incident.trang_thai === "da_duyet") return "Chưa xác nhận thực thi";
  return "Chưa có kết quả";
}

function IncidentRecordDialog({
  incident,
  onClose,
}: {
  incident: IncidentHistoryItem;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  return (
    <dialog ref={dialog} className="incident-record" aria-labelledby="record-title" onClose={onClose}>
      <header className="modal__head">
        <h2 id="record-title">Sự cố #{incident.su_kien_id} · {positionName(incident.can_ho)}</h2>
        <form method="dialog">
          <button type="submit" className="btn btn--secondary btn--sm">Đóng</button>
        </form>
      </header>
      <div className="incident-record__body">
        <section className="panel">
          <div className="panel__head"><h3>Quyết định và thực thi</h3></div>
          <dl className="fact-list">
            <div><dt>Trạng thái</dt><dd>{STATUS[incident.trang_thai].label}</dd></div>
            <div><dt>Hành động đề xuất</dt><dd>{formatProposals(incident.hanh_dong_de_xuat)}</dd></div>
            <div><dt>Thời điểm quyết định</dt><dd>{formatDateTime(incident.quyet_dinh_luc)}</dd></div>
            <div><dt>Người xử lý</dt><dd>{incident.quyet_dinh_boi || "Chưa xác định"}</dd></div>
            <div><dt>Kết quả</dt><dd>{executionLabel(incident)}</dd></div>
            {incident.ly_do_quyet_dinh ? (
              <div><dt>Lý do quyết định</dt><dd>{incident.ly_do_quyet_dinh}</dd></div>
            ) : null}
            {incident.ly_do_thuc_thi ? (
              <div><dt>Lý do</dt><dd>{incident.ly_do_thuc_thi}</dd></div>
            ) : null}
          </dl>
          {incident.ket_qua_hanh_dong?.length ? (
            <ActionList actions={incident.ket_qua_hanh_dong} emptyText="" />
          ) : null}
        </section>
        <AutoActions actions={incident.hanh_dong_tu_dong} />
        <AnalysisCard analysis={incident.phan_tich} />
        <section className="panel">
          <div className="panel__head"><h3>Bằng chứng gốc</h3></div>
          <EvidenceTable evidence={incident.bang_chung} />
        </section>
      </div>
    </dialog>
  );
}

function IncidentHistoryResults({
  filters = INITIAL_FILTERS,
  reconciliation = false,
}: {
  filters?: IncidentHistoryFilters;
  reconciliation?: boolean;
}) {
  const history = usePolling(
    (signal) => reconciliation ? getReconciliationIncidents(signal) : getIncidentHistory(filters, signal),
    15000,
    true,
    25000,
  );
  const [selected, setSelected] = useState<IncidentHistoryItem | null>(null);
  const error = history.error ? describeApiError(history.error) : null;
  const rows = history.data ?? [];

  if (history.loading && !history.data) {
    return <LoadingSkeleton label={reconciliation ? "Đang tải danh sách đối soát" : "Đang tải lịch sử sự cố"} rows={4} />;
  }
  if (error && !history.data) {
    // 404 ở đây là backend chưa có route (bản deploy cũ), không phải sự cố đổi trạng thái.
    const missingApi = history.error?.status === 404;
    return (
      <ErrorState
        title={missingApi
          ? reconciliation ? "API đối soát chưa khả dụng" : "API lịch sử sự cố chưa khả dụng"
          : error.title}
        message={missingApi
          ? "Backend đang chạy bản chưa có API này. Deploy lại backend bằng code mới nhất rồi thử lại."
          : error.message}
        onRetry={history.refresh}
      />
    );
  }

  return (
    <>
      {error ? (
        <InlineNotice tone="warning" title="Đang hiển thị dữ liệu lần tải trước" message={error.message} />
      ) : null}
      {rows.length ? (
        <section className="panel">
          <div className="panel__head">
            <h2>{reconciliation ? "Sự cố cần kiểm tra" : "Sự cố đã ghi nhận"}</h2>
            <button type="button" className="btn btn--secondary btn--sm" onClick={history.refresh}>Tải lại</button>
          </div>
          <div className="table-wrap" role="region" aria-label="Bảng lịch sử sự cố" tabIndex={0}>
            <table className="data-table incident-history-table">
              <thead>
                <tr>
                  <th scope="col">Thời điểm đo</th>
                  <th scope="col">Vị trí</th>
                  <th scope="col">Mức độ</th>
                  <th scope="col">Nhận định</th>
                  <th scope="col">Hành động</th>
                  <th scope="col">Kết quả</th>
                  <th scope="col">Người xử lý</th>
                  <th scope="col">Trạng thái</th>
                  <th scope="col">Chi tiết</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((item) => {
                  const severity = severityFromIncident(item);
                  const status = STATUS[item.trang_thai] ?? STATUS.cho_phe_duyet;
                  return (
                    <tr key={item.su_kien_id}>
                      <td>{formatDateTime(item.bang_chung?.[0]?.thoi_gian)}</td>
                      <td>{positionName(item.can_ho)}</td>
                      <td><span className={`pill pill--${severity.tone}`}>{severity.key === "cao" ? "Cao" : severity.label}</span></td>
                      <td>{incidentReason(item.phan_tich)}</td>
                      <td>{formatProposals(item.hanh_dong_de_xuat)}</td>
                      <td>{executionLabel(item)}</td>
                      <td>{item.quyet_dinh_boi || "—"}</td>
                      <td><span className={`pill pill--${status.tone}`}>{status.label}</span></td>
                      <td>
                        <button type="button" className="btn btn--secondary btn--sm"
                          aria-label={`Xem sự cố #${item.su_kien_id}`} onClick={() => setSelected(item)}>
                          Xem
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="field-note">
            {rows.length === INCIDENT_HISTORY_LIMIT ? `Hiển thị tối đa ${INCIDENT_HISTORY_LIMIT} sự cố mới nhất. ` : ""}
            Mức độ lấy từ bộ phát hiện của backend; bản ghi cũ chưa có mức thì suy ra từ bằng chứng theo ngưỡng cố định.
          </p>
        </section>
      ) : (
        <EmptyState
          title={reconciliation ? "Chưa có sự cố cần đối soát" : "Chưa có sự cố phù hợp"}
          message={reconciliation ? "Khi có sự cố chờ duyệt hoặc thiếu kết quả thực thi, chúng sẽ xuất hiện ở đây." : "Đổi bộ lọc để xem các sự cố khác."}
          action={<button type="button" className="btn btn--secondary" onClick={history.refresh}>Tải lại</button>} />
      )}
      {selected ? <IncidentRecordDialog incident={selected} onClose={() => setSelected(null)} /> : null}
    </>
  );
}

export function ReconciliationPage() {
  const { isBql } = useRole();
  if (!isBql) {
    return <AccessDenied title="Màn đối soát chỉ dành cho BQL" message="Tài khoản BQL mới có quyền xem danh sách này." />;
  }

  return (
    <div className="history-page">
      <div className="page-head">
        <div>
          <h1>Cần đối soát</h1>
          <p className="page-head__subtitle">Sự cố còn chờ duyệt, đã duyệt thiếu kết quả thực thi, và yêu cầu chưa xác nhận từ tab này.</p>
        </div>
      </div>
      <IncidentHistoryResults reconciliation />
    </div>
  );
}

export function IncidentHistoryPage() {
  const { isBql } = useRole();
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [invalidRange, setInvalidRange] = useState(false);

  const applyFilters = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const next: IncidentHistoryFilters = {
      apartment: String(fields.get("apartment")).trim(),
      status: fields.get("status") as IncidentHistoryFilters["status"],
      from: String(fields.get("from")),
      to: String(fields.get("to")),
    };
    const invalid = Boolean(next.from && next.to && next.from > next.to);
    setInvalidRange(invalid);
    if (!invalid) setFilters(next);
  };

  if (!isBql) {
    return <AccessDenied title="Lịch sử sự cố chỉ dành cho BQL" message="Cư dân xem cảnh báo của căn hộ mình và hành lang chung trên trang tổng quan." />;
  }

  return (
    <div className="history-page">
      <div className="page-head">
        <div>
          <h1>Lịch sử sự cố</h1>
          <p className="page-head__subtitle">Xem bằng chứng, quyết định duyệt và kết quả thực thi.</p>
        </div>
        <AppLink href="/lich-su/cam-bien" className="btn btn--secondary">Lịch sử cảm biến</AppLink>
      </div>
      <form className="panel" onSubmit={applyFilters}
        onReset={() => { setFilters(INITIAL_FILTERS); setInvalidRange(false); }}>
        <div className="history-filters incident-history-filters">
          <label className="field"><span>Vị trí</span><input name="apartment" maxLength={32} placeholder="Tất cả (0 = hành lang chung)" /></label>
          <label className="field">
            <span>Trạng thái</span>
            <select name="status" defaultValue="">
              <option value="">Tất cả</option>
              {Object.entries(STATUS).map(([key, status]) => <option key={key} value={key}>{status.label}</option>)}
            </select>
          </label>
          <label className="field"><span>Từ ngày quyết định</span><input name="from" type="date" aria-invalid={invalidRange} /></label>
          <label className="field"><span>Đến ngày quyết định</span><input name="to" type="date" aria-invalid={invalidRange} /></label>
          <div className="history-actions">
            <button type="submit" className="btn btn--primary">Lọc</button>
            <button type="reset" className="btn btn--ghost">Xóa lọc</button>
          </div>
        </div>
        <p className="field-note">Khoảng ngày tính theo giờ Việt Nam và áp dụng cho sự cố đã có quyết định.</p>
        {invalidRange ? <p role="alert">Ngày bắt đầu phải bằng hoặc trước ngày kết thúc.</p> : null}
      </form>
      <IncidentHistoryResults key={JSON.stringify(filters)} filters={filters} />
    </div>
  );
}
