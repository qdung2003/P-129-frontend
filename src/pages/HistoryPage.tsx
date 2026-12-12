import { useMemo, useState } from "react";
import {
  describeApiError,
  getTelemetryRange,
  type TelemetryRange,
} from "../api/client";
import type { TelemetryRow } from "../api/types";
import { TelemetryTrend } from "../components/TelemetryTrend";
import {
  AccessDenied,
  ErrorState,
  InlineNotice,
  LoadingSkeleton,
} from "../components/states";
import {
  ArrowLeftIcon,
  FilterIcon,
  HistoryIcon,
  RefreshIcon,
} from "../components/icons";
import { usePolling } from "../hooks/usePolling";
import { ALL_POSITIONS, formatDateTime, formatNumber, positionName } from "../lib/format";
import { severityFromHistoryRow, NGUONG_NHIET, NGUONG_KHOI } from "../lib/severity";
import { AppLink } from "../router";
import { useRole } from "../state/role";

const NGUONG_LABEL = "Chạm ngưỡng cảnh báo khi ≥";

type SeverityFilter = "all" | "abnormal" | "normal";

// Độ phân giải do backend quyết định (gop_giay); bucketLabel chỉ để hiển thị.
const RANGE_OPTIONS: {
  value: TelemetryRange;
  label: string;
  bucketLabel: string | null;
  refreshMs: number;
}[] = [
  { value: "1h", label: "1 giờ gần nhất · từng số đo", bucketLabel: null, refreshMs: 15000 },
  { value: "24h", label: "24 giờ gần nhất · mỗi phút", bucketLabel: "1 phút", refreshMs: 60000 },
  { value: "7d", label: "7 ngày gần nhất · mỗi 10 phút", bucketLabel: "10 phút", refreshMs: 60000 },
];

// Bảng chỉ vẽ chừng này dòng mới nhất (1 giờ từng số đo có thể tới 3.600 dòng); CSV xuất đủ.
const TABLE_LIMIT = 300;

const SEVERITY_OPTIONS: { value: SeverityFilter; label: string }[] = [
  { value: "all", label: "Tất cả mức độ" },
  { value: "abnormal", label: "Có dấu hiệu bất thường" },
  { value: "normal", label: "Bình thường" },
];

const COLUMNS = [
  "Thời gian",
  "Vị trí",
  "Nhiệt độ",
  "Khói",
  "Gas",
  "Nước",
  "Trạng thái",
];

function metricMax(rows: TelemetryRow[], key: "nhiet_do" | "khoi"): number | null {
  const values = rows
    .map((row) => row[key])
    .filter((value): value is number => value != null && Number.isFinite(value));
  return values.length ? Math.max(...values) : null;
}

// Khoảng thời gian đã lọc ở backend; ở đây chỉ lọc mức độ. Dòng không còn nhãn (mốc cũ) hoặc
// "Thiếu dữ liệu" không thuộc "Bình thường" cũng không thuộc "Có dấu hiệu bất thường".
function filterRows(rows: TelemetryRow[], severity: SeverityFilter): TelemetryRow[] {
  if (severity === "all") return rows;
  return rows.filter((row) => {
    const key = severityFromHistoryRow(row)?.key;
    if (key == null || key === "khong_du_du_lieu") return false;
    return severity === "normal" ? key === "an_toan" : key !== "an_toan";
  });
}

function csvCell(value: string | number | null | undefined): string {
  const text = value == null ? "" : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function exportCsv(rows: TelemetryRow[], apartment: string, range: TelemetryRange, bucketed: boolean): void {
  // Dòng gộp là giá trị cao nhất trong mốc: ghi rõ _max để người đọc CSV không nhầm với số đo đơn.
  const suffix = bucketed ? "_max" : "";
  const header = [
    bucketed ? "thoi_gian_dau_moc" : "thoi_gian",
    "can_ho",
    `nhiet_do_c${suffix}`,
    `khoi_ppm${suffix}`,
    `gas_pct_lel${suffix}`,
    `muc_nuoc_cm${suffix}`,
    `muc_canh_bao${suffix}`, // 0-4; trống = không còn nhãn
  ];
  const body = rows.map((row) =>
    [
      row.thoi_gian,
      row.can_ho,
      row.nhiet_do,
      row.khoi,
      row.gas,
      row.nuoc,
      row.ket_qua_rule?.muc_rule ?? row.muc_canh_bao,
    ]
      .map(csvCell)
      .join(","),
  );
  const blob = new Blob(["\uFEFF" + [header.join(","), ...body].join("\r\n")], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `sentineliot-so-do-${apartment}-${range}-${new Date()
    .toISOString()
    .slice(0, 19)
    .replace(/[:T]/g, "-")}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function HistoryPage() {
  const { apartment, isBql } = useRole();
  // BQL chọn vị trí ngay trên trang (hành lang chung, căn 1-4); mặc định là vị trí của hồ sơ.
  const [position, setPosition] = useState(apartment);
  const [range, setRange] = useState<TelemetryRange>("1h");
  if (!isBql) {
    return <AccessDenied title="Lịch sử cảm biến chỉ dành cho BQL"
      message="Cư dân xem số đo của căn hộ mình trên trang tổng quan." />;
  }
  // Đổi vị trí hoặc khoảng → tải lại từ đầu, không trộn dữ liệu của lựa chọn cũ.
  return (
    <ApartmentHistory
      key={`${position}:${range}`}
      apartment={position}
      range={range}
      onSelectPosition={setPosition}
      onSelectRange={setRange}
    />
  );
}

function ApartmentHistory({
  apartment,
  range,
  onSelectPosition,
  onSelectRange,
}: {
  apartment: string;
  range: TelemetryRange;
  onSelectPosition: (position: string) => void;
  onSelectRange: (range: TelemetryRange) => void;
}) {
  const positions = ALL_POSITIONS.includes(apartment) ? ALL_POSITIONS : [...ALL_POSITIONS, apartment];
  const rangeOption = RANGE_OPTIONS.find((option) => option.value === range) ?? RANGE_OPTIONS[0];
  const [severity, setSeverity] = useState<SeverityFilter>("all");
  const history = usePolling(
    (signal) => getTelemetryRange(apartment, range, signal),
    rangeOption.refreshMs,
  );

  const allRows = useMemo(() => history.data?.rows ?? [], [history.data]);
  const bucketed = (history.data?.bucketSeconds ?? 1) > 1;
  const filteredRows = useMemo(
    () => filterRows(allRows, severity),
    [allRows, severity],
  );
  const visibleRows = filteredRows.slice(0, TABLE_LIMIT);
  const columns = bucketed
    ? ["Thời gian (đầu mốc)", ...COLUMNS.slice(1, -1), "Mức cao nhất"]
    : COLUMNS;
  const hasUnlabeled = allRows.some((row) => !row.ket_qua_rule && row.muc_canh_bao == null);
  const latest = filteredRows[0] ?? null;
  const maxTemperature = metricMax(filteredRows, "nhiet_do");
  const maxSmoke = metricMax(filteredRows, "khoi");
  const errorCopy = history.error ? describeApiError(history.error) : null;
  const initialLoading = history.loading && !history.data;

  return (
    <div className="history-page">
      <AppLink href="/" className="back-link">
        <ArrowLeftIcon size={16} />
        Tổng quan
      </AppLink>

      <div className="page-head">
        <div>
          <p className="eyebrow">BQL · Dữ liệu thật</p>
          <h1>Lịch sử cảm biến</h1>
          <p className="page-head__subtitle">
            Số đo cảm biến của {positionName(apartment).toLowerCase()}: 1 giờ gần nhất xem
            từng số đo, 24 giờ gộp mỗi phút, 7 ngày gộp mỗi 10 phút.
          </p>
        </div>
        <label className="select-field">
          <span>Vị trí</span>
          <select value={apartment} onChange={(event) => onSelectPosition(event.target.value)}>
            {positions.map((value) => (
              <option key={value} value={value}>{positionName(value)}</option>
            ))}
          </select>
        </label>
      </div>

      {errorCopy && !history.data ? (
        <ErrorState
          title={errorCopy.title}
          message={errorCopy.message}
          onRetry={history.refresh}
        />
      ) : initialLoading ? (
        <section className="panel">
          <LoadingSkeleton label="Đang tải lịch sử cảm biến" rows={9} />
        </section>
      ) : (
        <>
          <section className="panel">
            <div className="panel__head">
              <h2>Bộ lọc</h2>
              <FilterIcon size={18} />
            </div>
            <div className="history-filters">
              <label className="field">
                <span>Khoảng thời gian</span>
                <select
                  value={range}
                  onChange={(event) => onSelectRange(event.target.value as TelemetryRange)}
                >
                  {RANGE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Mức độ</span>
                <select
                  value={severity}
                  onChange={(event) =>
                    setSeverity(event.target.value as SeverityFilter)
                  }
                >
                  {SEVERITY_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <div className="history-actions">
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={history.refresh}
                >
                  <RefreshIcon size={15} />
                  Làm mới
                </button>
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={() => exportCsv(filteredRows, apartment, range, bucketed)}
                  disabled={filteredRows.length === 0}
                >
                  Xuất CSV
                </button>
              </div>
            </div>
            <p className="field-note">
              Hiển thị {formatNumber(filteredRows.length)} / {formatNumber(allRows.length)}{" "}
              {bucketed
                ? `mốc ${rangeOption.bucketLabel}. Mỗi dòng là giá trị và mức cảnh báo cao nhất trong mốc, nên đỉnh ngắn vẫn hiện.`
                : "số đo."}{" "}
              {hasUnlabeled
                ? "Mốc trước 00:00 hôm qua không còn nhãn T1/T2/T3 nên cột mức hiện “—” và không thuộc bộ lọc mức độ. "
                : ""}
              {filteredRows.length > TABLE_LIMIT
                ? `Bảng hiện ${TABLE_LIMIT} dòng mới nhất; Xuất CSV lấy đủ ${formatNumber(filteredRows.length)} dòng. `
                : ""}
              Tự cập nhật mỗi {rangeOption.refreshMs / 1000} giây.
            </p>
          </section>

          <div className="stat-grid">
            <article className="stat-card">
              <span>Số dòng hiển thị</span>
              <strong>{formatNumber(filteredRows.length)}</strong>
              <small>{positionName(apartment)}</small>
            </article>
            <article className="stat-card">
              <span>{bucketed ? "Mốc gần nhất" : "Đo gần nhất"}</span>
              <strong className="stat-card__time">
                {formatDateTime(latest?.thoi_gian)}
              </strong>
              <small>{latest ? positionName(latest.can_ho) : "Chưa có số đo"}</small>
            </article>
            <article
              className={
                maxTemperature != null && maxTemperature >= NGUONG_NHIET
                  ? "stat-card stat-card--alert"
                  : "stat-card"
              }
            >
              <span>Nhiệt độ cao nhất</span>
              <strong>
                {formatNumber(maxTemperature)} <small>°C</small>
              </strong>
              <small>{NGUONG_LABEL} {NGUONG_NHIET} °C</small>
            </article>
            <article
              className={
                maxSmoke != null && maxSmoke >= NGUONG_KHOI
                  ? "stat-card stat-card--alert"
                  : "stat-card"
              }
            >
              <span>Khói cao nhất</span>
              <strong>
                {formatNumber(maxSmoke)} <small>ppm</small>
              </strong>
              <small>{NGUONG_LABEL} {NGUONG_KHOI} ppm</small>
            </article>
          </div>

          {history.data?.memoryOnly ? (
            <InlineNotice
              tone="warning"
              title="Không đọc được lịch sử trong DB"
              message="Đang hiển thị số đo còn trong bộ nhớ backend (khoảng 20-40 phút gần nhất). Thử lại sau để xem đủ khoảng đã chọn."
              actionLabel="Thử lại"
              onAction={history.refresh}
            />
          ) : null}

          {errorCopy ? (
            <InlineNotice
              tone="warning"
              title="Không làm mới được lịch sử"
              message="Đang hiển thị lần tải gần nhất. Thử lại để cập nhật dữ liệu mới."
              actionLabel="Thử lại"
              onAction={history.refresh}
            />
          ) : null}

          {filteredRows.length > 0 ? (
            <section className="panel">
              <div className="panel__head">
                <h2>Xu hướng theo bộ lọc</h2>
                <span className="chip chip--muted">
                  {bucketed
                    ? `${formatNumber(filteredRows.length)} mốc ${rangeOption.bucketLabel} · giá trị cao nhất`
                    : `${formatNumber(filteredRows.length)} số đo`}
                </span>
              </div>
              <TelemetryTrend rows={filteredRows} samples={filteredRows.length} />
            </section>
          ) : null}

          <section className="panel panel--flush">
            <div className="table-wrap">
              <table className="data-table history-table">
                <caption className="sr-only">Lịch sử cảm biến theo khoảng thời gian</caption>
                <thead>
                  <tr>
                    {columns.map((column) => (
                      <th key={column} scope="col">
                        {column}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredRows.length === 0 ? (
                    <tr>
                      <td colSpan={columns.length}>
                        <div className="table-empty">
                          <span className="table-empty__icon">
                            <HistoryIcon size={26} />
                          </span>
                          <strong>Không có số đo phù hợp bộ lọc</strong>
                          <p>
                            Thử chọn khoảng thời gian dài hơn hoặc “Tất cả mức độ”.
                          </p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    visibleRows.map((row, index) => {
                      const rowSeverity = severityFromHistoryRow(row);
                      return (
                        <tr key={`${row.id ?? row.thoi_gian}-${index}`}>
                          <td className="nowrap">{formatDateTime(row.thoi_gian)}</td>
                          <td>{positionName(row.can_ho)}</td>
                          <td className="nowrap">
                            <strong>{formatNumber(row.nhiet_do)}</strong> °C
                          </td>
                          <td className="nowrap">
                            <strong>{formatNumber(row.khoi)}</strong> ppm
                          </td>
                          <td className="nowrap">
                            <strong>{formatNumber(row.gas)}</strong> %LEL
                          </td>
                          <td className="nowrap">
                            <strong>{formatNumber(row.nuoc)}</strong> cm
                          </td>
                          <td>
                            {rowSeverity ? (
                              <span
                                className={`pill pill--${rowSeverity.tone}`}
                                title={rowSeverity.description}
                              >
                                {rowSeverity.shortLabel}
                              </span>
                            ) : (
                              <span title="Mốc cũ hơn bảng nhãn (giữ từ 00:00 hôm qua): không còn nhãn để biết mức">
                                —
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <p className="data-source">
            Mức độ lấy từ nhãn T1/T2/T3 bộ phát hiện đã ghi lúc nhận số đo; số đo không có nhãn là An toàn. Xem chi tiết sự cố để biết mức đã ghi nhận.
          </p>
        </>
      )}
    </div>
  );
}
