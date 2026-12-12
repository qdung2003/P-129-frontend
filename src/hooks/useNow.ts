import { useEffect, useState } from "react";

/** Thời điểm hiện tại (ms), cập nhật mỗi `intervalMs` — dùng cho đồng hồ đếm ngược. */
export function useNow(intervalMs = 1000, enabled = true): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!enabled) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs, enabled]);

  return now;
}
