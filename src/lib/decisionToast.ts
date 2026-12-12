import type { DecisionResponse } from "../api/types";

export interface DecisionToast {
  tone: "success" | "info" | "warning";
  title: string;
  message: string;
}

/** Thông báo sau khi BQL quyết định — dùng chung cho trang chi tiết và hộp thoại cảnh báo. */
export function decisionToast(result: DecisionResponse): DecisionToast {
  if (result.quyet_dinh === "reject") {
    return {
      tone: "info",
      title: "Đã từ chối hành động",
      message: "Backend đã ghi nhận từ chối và không thực thi hành động.",
    };
  }
  if (result.ket_qua_thuc_thi === "bo_qua") {
    return {
      tone: "warning",
      title: "Đã duyệt — bỏ qua thực thi",
      message: result.ly_do_thuc_thi ?? "Các lệnh đã chạy cho căn hộ trong 5 phút gần nhất.",
    };
  }
  const executed = result.ket_qua_thuc_thi === "da_thuc_thi";
  return {
    tone: executed ? "success" : "warning",
    title: executed ? "Đã duyệt và thực thi" : "Đã duyệt, cần đối soát thực thi",
    message: result.ly_do_thuc_thi ?? (executed
      ? "Backend đã thực thi các lệnh mô phỏng."
      : "Kiểm tra kết quả trên màn Cần đối soát."),
  };
}
