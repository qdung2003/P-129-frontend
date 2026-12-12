import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "../api/client";

// Lỗi (vd backend vừa khởi động lại) → thử lại sau tối đa chừng này, không chờ hết chu kỳ dài.
const ERROR_RETRY_MS = 3000;
const REQUEST_TIMEOUT_MS = 10000;

export interface PollingState<T> {
  data: T | null;
  error: ApiError | null;
  loading: boolean;
  lastUpdated: Date | null;
  refresh: () => void;
}

export function usePolling<T>(
  loader: (signal: AbortSignal) => Promise<T>,
  intervalMs: number,
  enabled = true,
  timeoutMs = REQUEST_TIMEOUT_MS,
): PollingState<T> {
  const loaderRef = useRef(loader);
  const dataRef = useRef<T | null>(null);
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    loaderRef.current = loader;
  }, [loader]);

  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  const refresh = useCallback(() => {
    setNonce((value) => value + 1);
  }, []);

  useEffect(() => {
    if (!enabled) return;

    const controller = new AbortController();
    let alive = true;
    let timer: number | undefined;

    setLoading(dataRef.current === null);

    const run = async () => {
      const started = performance.now();
      let failed = false;
      // Mỗi lượt tải có controller riêng: hủy khi effect dọn dẹp hoặc quá REQUEST_TIMEOUT_MS.
      // Không dùng AbortSignal.any/AbortSignal.timeout: Safari < 17.4, Chrome < 116, Firefox < 124
      // chưa có AbortSignal.any nên lượt tải nào cũng lỗi ngay và trang không bao giờ có dữ liệu.
      const attempt = new AbortController();
      const abortAttempt = () => attempt.abort();
      controller.signal.addEventListener("abort", abortAttempt);
      const timeout = window.setTimeout(abortAttempt, timeoutMs);
      try {
        const result = await loaderRef.current(attempt.signal);
        if (!alive) return;
        setData(result);
        setError(null);
        setLastUpdated(new Date());
      } catch (caught) {
        if (!alive || controller.signal.aborted) return;
        failed = true;
        const timedOut = attempt.signal.aborted && !controller.signal.aborted;
        setError(
          caught instanceof ApiError
            ? caught
            : new ApiError(
                0,
                timedOut
                  ? "Hết thời gian chờ khi tải dữ liệu."
                  : "Lỗi không xác định khi tải dữ liệu.",
              ),
        );
      } finally {
        window.clearTimeout(timeout);
        controller.signal.removeEventListener("abort", abortAttempt);
        if (alive) {
          setLoading(false);
          const period = failed ? Math.min(intervalMs, ERROR_RETRY_MS) : intervalMs;
          const remaining = period - (performance.now() - started);
          timer = window.setTimeout(run, failed ? period : Math.max(0, remaining));
        }
      }
    };

    void run();
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      alive = false;
      controller.abort();
      if (timer) window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [enabled, intervalMs, nonce, refresh, timeoutMs]);

  return { data, error, loading, lastUpdated, refresh };
}
