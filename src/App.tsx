import { useEffect, useState } from "react";
import { describeApiError, getPendingIncidents } from "./api/client";
import type { Incident } from "./api/types";
import { HitlModal } from "./components/HitlModal";
import { usePolling, type PollingState } from "./hooks/usePolling";
import { decisionToast } from "./lib/decisionToast";
import { AppShell } from "./components/AppShell";
import { AlertDetailPage } from "./pages/AlertDetailPage";
import { DashboardPage } from "./pages/DashboardPage";
import { HistoryPage } from "./pages/HistoryPage";
import { IncidentHistoryPage, ReconciliationPage } from "./pages/IncidentHistoryPage";
import { MqttDemoPage } from "./pages/MqttDemoPage";
import { AuthPage } from "./pages/AuthPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { matchAlertRoute, navigate, usePathname } from "./router";
import { AuthProvider, useAuth } from "./state/auth";
import { RoleProvider, useRole } from "./state/role";
import { ToastProvider, useToast } from "./state/toast";

function Routes({ incidents }: { incidents: PollingState<Incident[]> }) {
  const pathname = usePathname();

  if (pathname === "/") return <DashboardPage incidents={incidents} />;
  const alertId = matchAlertRoute(pathname);
  if (alertId !== null) return <AlertDetailPage key={alertId} />;
  if (pathname === "/lich-su" || pathname === "/lich-su/cam-bien") return <HistoryPage />;
  if (pathname === "/lich-su/su-co") return <IncidentHistoryPage />;
  if (pathname === "/can-doi-soat") return <ReconciliationPage />;
  if (pathname === "/mqtt-demo") return <MqttDemoPage />;
  return <NotFoundPage />;
}

function MonitoringApp() {
  const { isBql } = useRole();
  const pathname = usePathname();
  const { showToast } = useToast();
  const [dismissed, setDismissed] = useState<Set<number>>(() => new Set());
  // Backend đã giới hạn theo quyền: cư dân nhận sự cố của căn mình và hành lang chung.
  const incidents = usePolling(getPendingIncidents, 3000);
  // Không bật hộp thoại cảnh báo trên màn đối soát: dialog native khoá cả trang nên bảng không
  // tương tác được (trông như không render). Trang tổng quan đã có thẻ sự cố chờ duyệt.
  const incident = isBql && pathname !== "/" && pathname !== "/can-doi-soat"
    ? incidents.data?.find((item) => !dismissed.has(item.su_kien_id))
    : undefined;

  const dismiss = (id: number) => {
    setDismissed((previous) => new Set(previous).add(id));
  };

  return (
    <AppShell>
      <Routes incidents={incidents} />
      {incident && matchAlertRoute(pathname) === null ? (
        <HitlModal
          key={incident.su_kien_id}
          incident={incident}
          incoming
          onClose={() => dismiss(incident.su_kien_id)}
          onDecided={(result) => {
            dismiss(result.su_kien_id);
            incidents.refresh();
            showToast(decisionToast(result));
          }}
          onConflict={(error) => {
            dismiss(incident.su_kien_id);
            incidents.refresh();
            const copy = describeApiError(error);
            showToast({ tone: "warning", title: copy.title, message: copy.message });
          }}
          // Hộp thoại vẫn mở; danh sách chờ tiếp tục được tải nên đề xuất mới hiện ngay.
          onProposalsChanged={incidents.refresh}
          pendingSeenAt={incidents.lastUpdated}
        />
      ) : null}
    </AppShell>
  );
}

function SignedInApp() {
  const { session, account, loading } = useAuth();
  const pathname = usePathname();
  const signup = pathname === "/sign-up" || pathname === "/signup";
  const authRoute = signup || pathname === "/login";

  useEffect(() => {
    if (session && !loading && authRoute) navigate("/", true);
  }, [session, loading, authRoute]);

  if (loading || (session && authRoute)) {
    return <main className="auth-page"><p role="status">Đang tải phiên đăng nhập…</p></main>;
  }
  if (!session) return <AuthPage signup={signup} key={signup ? "signup" : "login"} />;

  return (
    <RoleProvider key={session.user.id} profile={account?.profile ?? null}>
      <ToastProvider>
        <MonitoringApp />
      </ToastProvider>
    </RoleProvider>
  );
}

export default function App() {
  return <AuthProvider><SignedInApp /></AuthProvider>;
}
