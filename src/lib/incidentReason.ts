import type { Analysis, Evidence, TelemetryRow } from "../api/types";
import { formatNumber } from "./format";
import { evidenceSensorLevel, NGUONG, sensorLevel, type SensorKey } from "./severity";

export function readingEvidence(reading?: Evidence | TelemetryRow | null): string {
  if (!reading) return "";
  return (Object.keys(NGUONG) as SensorKey[]).flatMap((key) => {
    const value = reading[key];
    // Mức lấy từ backend: số đo trực tiếp có ket_qua_rule, mẫu bằng chứng có nhãn T1/T2.
    const level = "ket_qua_rule" in reading ? sensorLevel(key, reading) : evidenceSensorLevel(key, reading);
    const { ten, donVi } = NGUONG[key];
    return level && level !== "an_toan" ? [`${ten} ${formatNumber(value)} ${donVi}`] : [];
  }).join(" · ");
}

// API chỉ trả nhận định (backend models/incidents.py Analysis); mã lý do phát hiện của bộ luật
// (vd nhiet_do_t1_cao) không gửi ra giao diện.
export function incidentReason(analysis?: Analysis | null): string {
  const text = analysis?.nhan_dinh?.trim();
  if (!text) return "Chưa có lý do phân loại.";

  // Nhận định cũ chỉ liệt kê số đo, không phải lý do phát hiện.
  if (/^Tại\s+\d{4}-\d{2}-\d{2}T/.test(text)) {
    return "Xem bảng bằng chứng trong chi tiết sự cố; chưa có lý do phân loại riêng.";
  }

  return text.length > 240 ? `${text.slice(0, 237)}…` : text;
}
