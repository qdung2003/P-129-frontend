import type {
  DecisionResponse,
  Incident,
  IncidentHistoryItem,
  IncidentStatus,
  TelemetryResponse,
  TelemetryRow,
} from "./types";

export const API_BASE = (
  import.meta.env.VITE_API_URL ?? "/api/v1"
).replace(/\/+$/, "");

// Vị trí mặc định khi chưa chọn: 0 = hành lang chung, 1-4 = căn hộ.
// VITE_SUPABASE_APARTMENT là tên cũ, vẫn đọc để .env cũ không phải sửa.
export const DEFAULT_APARTMENT =
  import.meta.env.VITE_DEFAULT_APARTMENT?.trim() ||
  import.meta.env.VITE_SUPABASE_APARTMENT?.trim() ||
  "1";

// Số đo luôn đọc qua backend: số đo trực tiếp nằm trong RAM của backend. Bảng sensor_data_second
// trên Supabase chỉ được ghi theo lô 20 phút (trễ 20-40 phút) và bật RLS, anon không đọc được.

export type ApiErrorSource = "backend";

export class ApiError extends Error {
  readonly status: number;
  readonly detail?: unknown;
  readonly source: ApiErrorSource;

  constructor(
    status: number,
    message: string,
    detail?: unknown,
    source: ApiErrorSource = "backend",
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
    this.source = source;
  }
}

export interface ErrorCopy {
  title: string;
  message: string;
  retryable: boolean;
}

export function describeApiError(error: unknown): ErrorCopy {
  if (!(error instanceof ApiError)) {
    return {
      title: "Lỗi không xác định",
      message: error instanceof Error ? error.message : "Thử lại thao tác.",
      retryable: true,
    };
  }

  switch (error.status) {
    case 0:
      return {
        title: "Không kết nối được backend",
        message:
          "Kiểm tra kết nối mạng rồi thử tải lại dữ liệu.",
        retryable: true,
      };
    case 401:
      return {
        title: "Phiên đăng nhập đã hết hạn",
        message: "Đăng nhập lại để tiếp tục.",
        retryable: false,
      };
    case 403:
      return {
        title: "Không có quyền",
        message:
          "Cư dân chỉ xem được căn hộ của mình và sự cố ở hành lang chung; duyệt hoặc từ chối sự cố cần tài khoản Ban quản lý (BQL).",
        retryable: false,
      };
    case 404:
      return {
        title: "Sự cố không còn chờ duyệt",
        message:
          "Tải lại danh sách để xem trạng thái mới.",
        retryable: true,
      };
    case 409:
      return {
        title: "Sự cố đã được xử lý",
        message:
          "Người khác vừa duyệt hoặc từ chối sự cố này. Tải lại danh sách để xem trạng thái mới.",
        retryable: true,
      };
    case 422:
      return {
        title: "Dữ liệu gửi không hợp lệ",
        message: "Backend từ chối payload. Kiểm tra contract API trước khi thử lại.",
        retryable: false,
      };
    case 500:
      return {
        title: "Backend gặp lỗi",
        message: "Tải lại dữ liệu hoặc thử lại thao tác.",
        retryable: true,
      };
    case 502:
      return {
        title: "Không đọc được dữ liệu",
        message: typeof error.detail === "string" ? error.detail : error.message,
        retryable: true,
      };
    case 503:
      return {
        title: "Dữ liệu backend chưa sẵn sàng",
        message:
          typeof error.detail === "string"
            ? error.detail
            : "Kiểm tra cấu hình Supabase trong .env ở thư mục gốc của backend.",
        retryable: true,
      };
    default:
      return {
        title: `Lỗi HTTP ${error.status}`,
        message: error.message,
        retryable: true,
      };
  }
}

function readDetail(body: unknown): string | undefined {
  if (!body || typeof body !== "object" || !("detail" in body)) return undefined;
  const detail = (body as { detail?: unknown }).detail;
  return typeof detail === "string" ? detail : undefined;
}

async function parseResponseBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

// Token phiên do POST /auth/login cấp (xem api/auth.ts, state/auth.tsx).
const SESSION_KEY = "sentineliot_session";

function sessionHeaders(): Record<string, string> {
  try {
    const token = localStorage.getItem(SESSION_KEY);
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

// 401 = phiên hết hạn/không hợp lệ → xoá phiên để App quay về trang đăng nhập.
function clearSession(): void {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    // localStorage bị chặn — App vẫn nhận sự kiện bên dưới.
  }
  window.dispatchEvent(new Event("sentineliot-auth-change"));
}

// Mọi API backend đều kiểm token: cư dân đọc căn của mình (và xem sự cố ở hành lang chung),
// BQL đọc mọi vị trí và duyệt sự cố.
async function request<T>(
  path: string,
  init: RequestInit = {},
  signal?: AbortSignal,
): Promise<T> {
  let response: Response;

  try {
    response = await fetch(`${API_BASE}${path}`, {
      cache: "no-store",
      ...init,
      signal,
      headers: {
        Accept: "application/json",
        ...sessionHeaders(),
        ...init.headers,
      },
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ApiError(0, "Không kết nối được backend.", error, "backend");
  }

  const body = await parseResponseBody(response);

  if (response.status === 401) clearSession();

  if (!response.ok) {
    throw new ApiError(
      response.status,
      response.status === 502 ? "API chưa trả được dữ liệu. Thử lại sau." : `Backend trả HTTP ${response.status}.`,
      readDetail(body) ?? (typeof body === "object" ? body : undefined),
      "backend",
    );
  }

  if (!response.headers.get("content-type")?.includes("application/json")) {
    throw new ApiError(502, "API trả về nội dung sai định dạng.");
  }

  return body as T;
}

export interface TelemetryHistoryOptions {
  limit?: number;
  apartment?: string;
}

export async function getTelemetryHistory(
  options: TelemetryHistoryOptions = {},
  signal?: AbortSignal,
): Promise<TelemetryRow[]> {
  const { limit = 60, apartment = DEFAULT_APARTMENT } = options;
  const query = new URLSearchParams({ can_ho: apartment, limit: String(limit) });
  const result = await request<TelemetryResponse>(`/telemetry/moi_nhat?${query}`, {}, signal);
  if (!Array.isArray(result?.du_lieu)) {
    throw new ApiError(502, "API trả sai định dạng số đo.");
  }
  return result.du_lieu;
}

export type TelemetryRange = "1h" | "24h" | "7d";

export interface TelemetryRangeResult {
  rows: TelemetryRow[];
  // 1 = từng số đo; lớn hơn = mỗi dòng là giá trị cao nhất trong mốc bucketSeconds giây.
  bucketSeconds: number;
  // DB không đọc được: chỉ có số đo còn trong bộ nhớ backend (khoảng 20-40 phút gần nhất).
  memoryOnly: boolean;
}

// Lịch sử số đo của một vị trí (chỉ BQL): 1h từng số đo, 24h mỗi phút, 7d mỗi 10 phút. Mới nhất trước.
export async function getTelemetryRange(
  apartment: string,
  range: TelemetryRange,
  signal?: AbortSignal,
): Promise<TelemetryRangeResult> {
  const query = new URLSearchParams({ can_ho: apartment, khoang: range });
  const result = await request<{ du_lieu?: unknown; gop_giay?: unknown; chi_trong_bo_nho?: unknown }>(
    `/telemetry/lich_su?${query}`,
    {},
    signal,
  );
  if (!Array.isArray(result?.du_lieu) || typeof result.gop_giay !== "number") {
    throw new ApiError(502, "API trả sai định dạng lịch sử số đo.");
  }
  return {
    rows: result.du_lieu as TelemetryRow[],
    bucketSeconds: result.gop_giay,
    memoryOnly: result.chi_trong_bo_nho === true,
  };
}

export type MoPhongStatus = {
  chay: boolean;
  muc: "thap" | "trung_binh" | "cao" | "khan_cap";
  can_ho: string[];
  so_ban_tin: number;
};

export async function getMoPhong(signal?: AbortSignal): Promise<MoPhongStatus> {
  return request<MoPhongStatus>("/telemetry/mo_phong", {}, signal);
}

export async function setMoPhong(body: {
  chay: boolean;
  can_ho?: string[];
  muc?: MoPhongStatus["muc"];
}): Promise<MoPhongStatus> {
  return request<MoPhongStatus>("/telemetry/mo_phong", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export async function getApartmentReadings(signal: AbortSignal, prefix?: string): Promise<TelemetryRow[]> {
  const query = prefix ? `?${new URLSearchParams({ toa: prefix })}` : "";
  const rows = (await request<{ du_lieu: TelemetryRow[] }>(`/telemetry/can_ho${query}`, {}, signal)).du_lieu;
  const rooms = new Map<string, TelemetryRow>();
  for (const row of rows) {
    if (!rooms.has(row.can_ho)) rooms.set(row.can_ho, row);
  }
  return Array.from(rooms.values()).sort((a, b) => a.can_ho.localeCompare(b.can_ho, "vi", { numeric: true }));
}

// API trả bản ghi mới nhất trước; giữ bản đầu tiên của mỗi sự cố.
function uniqueIncidents<T extends Incident>(rows: T[]): T[] {
  const incidents = new Map<number, T>();
  for (const row of rows) {
    if (!incidents.has(row.su_kien_id)) incidents.set(row.su_kien_id, row);
  }
  return [...incidents.values()];
}

export async function getPendingIncidents(
  signal?: AbortSignal,
): Promise<Incident[]> {
  const payload = await request<{ du_lieu?: Incident[] }>(
    "/su_co?trang_thai=cho_phe_duyet",
    {},
    signal,
  );

  // Sai định dạng phải là lỗi, không phải "không có cảnh báo": danh sách rỗng giả sẽ che sự cố thật.
  if (!Array.isArray(payload?.du_lieu)) {
    throw new ApiError(502, "Danh sách sự cố chờ duyệt sai định dạng.");
  }
  return uniqueIncidents(payload.du_lieu.filter((row) => row.trang_thai === "cho_phe_duyet"));
}

export interface IncidentHistoryFilters {
  apartment: string;
  status: IncidentStatus | "";
  from: string;
  to: string;
}

export const INCIDENT_HISTORY_LIMIT = 100;

export async function getIncidentHistory(
  filters: IncidentHistoryFilters,
  signal: AbortSignal,
  limit = INCIDENT_HISTORY_LIMIT,
): Promise<IncidentHistoryItem[]> {
  const params = new URLSearchParams({ limit: String(limit) });
  if (filters.apartment) params.set("can_ho", filters.apartment);
  if (filters.status) params.set("trang_thai", filters.status);
  if (filters.from) params.set("tu", `${filters.from}T00:00:00+07:00`);
  if (filters.to) params.set("den", `${filters.to}T23:59:59.999999+07:00`);
  const payload = await request<{ du_lieu?: unknown }>(
    `/su_co/lich_su?${params}`, {}, signal,
  );
  const rows = Array.isArray(payload?.du_lieu) ? payload.du_lieu : [];
  return uniqueIncidents(
    rows.filter((row): row is IncidentHistoryItem =>
      Boolean(row && typeof row === "object" && Number.isFinite((row as IncidentHistoryItem).su_kien_id)),
    ),
  );
}

/** Một sự cố kèm quyết định, theo mã; null khi không có (hoặc cư dân không được xem: backend trả 404). */
export async function getIncident(id: number, signal: AbortSignal): Promise<IncidentHistoryItem | null> {
  let item: IncidentHistoryItem;
  try {
    item = await request<IncidentHistoryItem>(`/su_co/${id}`, {}, signal);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
  if (item?.su_kien_id !== id) {
    throw new ApiError(502, "Backend trả sai sự cố được yêu cầu.");
  }
  releaseDecidedLock(item);
  return item;
}

// Khóa quyết định trong tab: gửi duyệt/từ chối mà không biết kết quả (mất mạng, lỗi 5xx) thì khóa sự cố trong
// tab này để không gửi lần hai. Giá trị là thời điểm gửi (ms), khóa cũ ghi "1".
const DECISION_LOCK_PREFIX = `sentineliot:unconfirmed-decision:${API_BASE}:`;
// Backend thử ghi tối đa 3 lượt, mỗi lượt vài lệnh gọi Supabase (giới hạn 20 giây mỗi lệnh): yêu cầu cũ có thể
// còn chạy khoảng 3 phút. Thấy sự cố vẫn chờ duyệt sau chừng này kể từ lúc gửi thì yêu cầu cũ chắc chắn không
// được ghi, BQL mở khóa để thử lại được.
export const DECISION_UNLOCK_AFTER_MS = 5 * 60 * 1000;

function decisionLockedAt(id: number): number | null {
  try {
    const value = sessionStorage.getItem(DECISION_LOCK_PREFIX + id);
    if (value === null) return null;
    const at = Number(value);
    return Number.isFinite(at) ? at : 0;
  } catch {
    return null;
  }
}

export function isDecisionLocked(id: number): boolean {
  return decisionLockedAt(id) !== null;
}

/** Mở khóa được không: `pendingSeenAt` là lúc tải được sự cố và thấy nó VẪN chờ duyệt (không dùng giờ hiện
 * tại: dữ liệu cũ từ trước khi đủ thời gian không chứng minh được yêu cầu cũ đã không ghi gì). */
export function canUnlockDecision(id: number, pendingSeenAt: Date | null | undefined): boolean {
  const lockedAt = decisionLockedAt(id);
  return lockedAt !== null && pendingSeenAt != null && pendingSeenAt.getTime() - lockedAt >= DECISION_UNLOCK_AFTER_MS;
}

export function unlockDecision(id: number): void {
  try {
    sessionStorage.removeItem(DECISION_LOCK_PREFIX + id);
  } catch {
    // Không đọc được sessionStorage thì cũng không có khóa nào để mở.
  }
}

// Sự cố đã có quyết định (của tab này hay người khác): đã biết kết quả, backend cũng không nhận quyết định mới.
function releaseDecidedLock(item: IncidentHistoryItem): void {
  if (item.trang_thai !== "cho_phe_duyet") unlockDecision(item.su_kien_id);
}

export const UNCONFIRMED_DECISION = {
  title: "Chưa xác nhận quyết định",
  message: "Chưa biết quyết định vừa gửi đã được ghi chưa nên tab này tạm khóa sự cố. "
    + "Kiểm tra trên màn Cần đối soát; nếu sau 5 phút sự cố vẫn chờ duyệt thì mở khóa được để thử lại.",
};

export const UNLOCKABLE_DECISION = {
  title: "Quyết định trước chưa được ghi",
  message: "Đã quá 5 phút mà sự cố vẫn chờ duyệt: quyết định gửi trước đó không được ghi. Mở khóa để duyệt lại.",
};

export async function getReconciliationIncidents(signal: AbortSignal): Promise<IncidentHistoryItem[]> {
  const params = new URLSearchParams();
  let keys: string[] = [];
  try {
    keys = Object.keys(sessionStorage);
  } catch {
    // Vẫn đọc được các sự cố backend đánh dấu cần đối soát.
  }
  const ids = keys
    .filter((key) => key.startsWith(DECISION_LOCK_PREFIX))
    .map((key) => Number(key.slice(DECISION_LOCK_PREFIX.length)))
    .filter((id) => Number.isSafeInteger(id) && id > 0)
    .sort((a, b) => b - a);
  for (const id of ids.slice(0, INCIDENT_HISTORY_LIMIT)) params.append("su_kien_id", String(id));
  const payload = await request<{ du_lieu?: unknown }>(
    `/su_co/can_doi_soat?${params}`, {}, signal,
  );
  const rows = Array.isArray(payload?.du_lieu) ? payload.du_lieu : [];
  const items = uniqueIncidents(
    rows.filter((row): row is IncidentHistoryItem =>
      Boolean(row && typeof row === "object" && Number.isFinite((row as IncidentHistoryItem).su_kien_id)),
    ),
  );
  // Lần tải này còn hiện sự cố đã có quyết định; khóa của nó được bỏ nên lần tải sau không hỏi lại.
  items.forEach(releaseDecidedLock);
  return items;
}

// Phản hồi không khớp sự cố/quyết định vừa gửi thì không được coi là thành công.
function validateDecision(
  result: DecisionResponse,
  id: number,
  decision: DecisionResponse["quyet_dinh"],
): DecisionResponse {
  if (result?.su_kien_id !== id || result.quyet_dinh !== decision) {
    throw new ApiError(502, "Chưa xác nhận được quyết định. Tải lại sự cố để kiểm tra trạng thái.");
  }
  return result;
}

/** Backend trả 409 với mã này khi danh sách lệnh đề xuất đã đổi so với danh sách BQL vừa duyệt. */
export const PROPOSALS_CHANGED = "de_xuat_da_thay_doi";

export function isProposalsChanged(error: unknown): boolean {
  return error instanceof ApiError && error.status === 409 && error.detail === PROPOSALS_CHANGED;
}

/** Backend trả 409 với mã này khi sự cố bị cập nhật liên tục nên chưa ghi được quyết định (chưa ghi gì). */
export const INCIDENT_BUSY = "su_co_dang_cap_nhat";

export function isIncidentBusy(error: unknown): boolean {
  return error instanceof ApiError && error.status === 409 && error.detail === INCIDENT_BUSY;
}

/** Duyệt cả danh sách lệnh BQL đang xem (`actions`); danh sách đã đổi thì backend từ chối (409). */
export async function approveIncident(id: number, actions: string[]): Promise<DecisionResponse> {
  return sendDecision(id, "approve", { hanh_dong: actions });
}

export async function rejectIncident(id: number, reason: string): Promise<DecisionResponse> {
  return sendDecision(id, "reject", { ly_do: reason });
}

async function sendDecision(
  id: number,
  decision: DecisionResponse["quyet_dinh"],
  payload: { hanh_dong: string[] } | { ly_do: string },
) {
  if (isDecisionLocked(id)) throw new Error(UNCONFIRMED_DECISION.message);
  const key = DECISION_LOCK_PREFIX + id;
  try {
    sessionStorage.setItem(key, String(Date.now()));
  } catch {
    throw new Error("Trình duyệt không lưu được trạng thái yêu cầu trong tab. Hãy bật bộ nhớ trang để tiếp tục.");
  }
  const action = decision === "approve" ? "dong_y" : "tu_choi";
  let result: DecisionResponse;
  try {
    const response = await request<DecisionResponse>(`/su_co/${id}/${action}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    result = validateDecision(response, id, decision);
  } catch (error) {
    // Lỗi xác thực, payload, đề xuất vừa đổi và sự cố đang bị cập nhật (409) đều bị từ chối trước khi
    // backend ghi gì: mở khóa để BQL thử lại trong tab này.
    if (
      error instanceof ApiError
      && ([401, 403, 422].includes(error.status) || isProposalsChanged(error) || isIncidentBusy(error))
    ) {
      sessionStorage.removeItem(key);
    }
    throw error;
  }
  sessionStorage.removeItem(key);
  return result;
}
