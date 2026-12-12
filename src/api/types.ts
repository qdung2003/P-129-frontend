export type Role = "cu_dan" | "bql";

export type DetectionStatus =
  | "binh_thuong"
  | "theo_doi"
  | "canh_bao"
  | "thieu_du_lieu";

export type AnalysisSource = "local" | "llm" | "local_du_phong";

export type Decision = "approve" | "reject";

export type ExecutionResult = "da_thuc_thi" | "bo_qua";

export type IncidentStatus = "cho_phe_duyet" | "da_duyet" | "tu_choi";

export type IncidentSeverity = "thap" | "trung_binh" | "cao" | "khan_cap";

export type SensorColumn = "nhiet_do_C" | "khoi_ppm" | "gas_pct_lel" | "muc_nuoc_cm";
export interface DetectionResult {
  muc_rule: number;
  muc_tung_cam_bien: Record<SensorColumn, number>;
  muc_threshold_tung_cam_bien: Record<SensorColumn, number>;
  muc_speed_tung_cam_bien: Record<SensorColumn, number>;
  du_du_lieu_tung_cam_bien?: Partial<Record<SensorColumn, boolean>>;
  /** Cảm biến mất đầu dò (hoặc vừa có lại): mức giữ theo số đo cuối đã biết. */
  cam_bien_giu_muc?: SensorColumn[];
  ly_do_rule: string[];
}

export interface TelemetryRow {
  id?: number | string;
  can_ho: string;
  thoi_gian: string;
  nhiet_do: number | null;
  khoi: number | null;
  gas: number | null;
  nuoc: number | null;
  ket_qua_rule?: DetectionResult | null;
  // Chỉ /telemetry/lich_su: nhãn T1/T2/T3 cao nhất (0-4) của số đo, dòng gộp = cao nhất trong mốc;
  // null = mốc cũ hơn bảng nhãn incident_second (giữ từ 00:00 hôm qua), không còn nhãn để biết mức.
  muc_canh_bao?: number | null;
}

export interface TelemetryResponse {
  thoi_gian_cap_nhat: string;
  du_lieu: TelemetryRow[];
}

export interface Evidence {
  // Mã căn hộ ở cấp sự cố (Incident.can_ho), không lặp trong từng mẫu.
  thoi_gian: string;
  nhiet_do?: number | null;
  khoi?: number | null;
  gas?: number | null;
  nuoc?: number | null;
  // null: mẫu thuộc cửa sổ bằng chứng, backend không phân loại riêng từng mẫu.
  trang_thai?: DetectionStatus | null;
  ly_do?: string | null;
  nhiet_do_threshold?: number | null;
  nhiet_do_speed?: number | null;
  khoi_threshold?: number | null;
  khoi_speed?: number | null;
  gas_threshold?: number | null;
  gas_speed?: number | null;
  nuoc_threshold?: number | null;
  nuoc_speed?: number | null;
}

export interface Analysis {
  nguon: AnalysisSource;
  so_mau: number;
  nhan_dinh: string;
  gioi_han?: string | null;
  do_la?: string | null;
}

export type IncidentType = "fire" | "gas" | "flood";

/** Lệnh chờ BQL duyệt (tên theo action_policy.ACTIONS của backend). */
export interface ProposedAction {
  ten_hanh_dong: string;
  // null: ẩn với cư dân, hoặc sự cố cũ.
  ly_do?: string | null;
}

/** Lệnh đã tự chạy ở mức Khẩn cấp, hoặc kết quả từng lệnh khi BQL duyệt (mô phỏng). */
export interface HandledAction {
  ten_hanh_dong: string;
  ket_qua: ExecutionResult;
  ly_do?: string | null;
  luc?: string | null;
}

export interface IncidentAdvice {
  nguon: "template" | "llm";
  loai_su_co: IncidentType[];
  // Giải thích cho BQL; cư dân nhận null.
  giai_thich?: string | null;
  // Hướng dẫn soạn sẵn theo loại sự cố.
  huong_dan_cu_dan: string[];
  // Hướng dẫn bổ sung do LLM viết; cư dân chỉ nhận ở mức Khẩn cấp.
  huong_dan_bo_sung: string[];
}

export interface Incident {
  su_kien_id: number;
  can_ho: string;
  // Mức do bộ phát hiện xác định; không đổi vì BQL chậm phản hồi.
  muc_do?: IncidentSeverity | null;
  // Mức ưu tiên xử lý: mức Cao quá hạn được nâng lên Khẩn cấp nhưng KHÔNG tự thực thi.
  muc_uu_tien?: IncidentSeverity | null;
  // Hạn BQL duyệt (ISO 8601). null: không còn hạn (đã quá hạn ở mức Cao) hoặc bản ghi cũ.
  han_duyet_luc?: string | null;
  qua_han_duyet?: boolean;
  thong_bao_bql?: string | null;
  bang_chung: Evidence[];
  phan_tich: Analysis;
  // null: sự cố tạo trước khi có tư vấn theo loại sự cố.
  tu_van?: IncidentAdvice | null;
  // Lệnh backend đã tự chạy ở mức Khẩn cấp, không chờ BQL.
  hanh_dong_tu_dong: HandledAction[];
  // BQL duyệt cả danh sách; rỗng khi mọi lệnh đã tự chạy.
  hanh_dong_de_xuat: ProposedAction[];
  trang_thai: IncidentStatus;
}

export interface IncidentHistoryItem extends Incident {
  quyet_dinh?: Decision | null;
  quyet_dinh_luc?: string | null;
  quyet_dinh_boi?: string | null;
  ly_do_quyet_dinh?: string | null;
  ket_qua_thuc_thi?: ExecutionResult | null;
  ly_do_thuc_thi?: string | null;
  ket_qua_hanh_dong?: HandledAction[];
}

export interface DecisionResponse {
  su_kien_id: number;
  can_ho: string;
  quyet_dinh: Decision;
  ly_do_quyet_dinh?: string | null;
  ket_qua_thuc_thi?: ExecutionResult | null;
  ly_do_thuc_thi?: string | null;
  ket_qua_hanh_dong?: HandledAction[];
  bang_chung?: Evidence[];
}
