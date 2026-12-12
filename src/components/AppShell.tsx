import { useState, type ReactNode } from "react";
import { AppLink, navigate, usePathname } from "../router";
import { useRole } from "../state/role";
import { useAuth } from "../state/auth";
import {
  HistoryIcon,
  ShieldIcon,
  UserIcon,
} from "./icons";
import { ChatWidget } from "./ChatWidget";

export function AppShell({ children }: { children: ReactNode }) {
  const { isBql } = useRole();
  const { session, account } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState(false);
  const pathname = usePathname();
  const metadataName = session?.user.user_metadata.display_name;
  const displayName = account?.profile?.username ||
    (typeof metadataName === "string" ? metadataName : "") || session?.user.email;

  const logout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    setLogoutError(false);
    try {
      localStorage.removeItem("sentineliot_session");
      window.dispatchEvent(new Event("sentineliot-auth-change"));
      navigate("/login", true);
    } catch {
      setLogoutError(true);
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <div className="app">
      <a className="skip-link" href="#main-content">
        Bỏ qua điều hướng
      </a>
      <header className="topbar">
        <div className="topbar__inner">
          <AppLink href="/" className="brand" aria-label="SentinelIoT - Tổng quan">
            <span className="brand__mark">
              <ShieldIcon size={23} />
            </span>
            <span className="brand__text">
              <strong>SentinelIoT</strong>
              <small>Giám sát an toàn căn hộ</small>
            </span>
          </AppLink>

          <nav className="nav" aria-label="Điều hướng chính">
            <AppLink
              href="/"
              className={pathname === "/" ? "nav__link is-active" : "nav__link"}
            >
              Tổng quan
            </AppLink>
            <AppLink
              href="/mqtt-demo"
              className={pathname === "/mqtt-demo" ? "nav__link is-active" : "nav__link"}
            >
              Mô phỏng cảm biến
            </AppLink>
            {isBql ? (
              <AppLink
                href="/lich-su/su-co"
                className={
                  pathname.startsWith("/lich-su") ? "nav__link is-active" : "nav__link"
                }
              >
                <HistoryIcon size={16} />
                Lịch sử BQL
              </AppLink>
            ) : null}
            {isBql ? (
              <AppLink
                href="/can-doi-soat"
                className={pathname === "/can-doi-soat" ? "nav__link is-active" : "nav__link"}
                aria-current={pathname === "/can-doi-soat" ? "page" : undefined}
              >
                Cần đối soát
              </AppLink>
            ) : null}
          </nav>

          <div className="account-controls">
            <div className="account-summary">
              <UserIcon size={17} />
              <span><strong>{displayName}</strong><small>{isBql ? "BQL" : "Cư dân"}</small></span>
            </div>
            <button type="button" className="btn btn--secondary btn--sm" disabled={loggingOut} onClick={() => void logout()}>
              {loggingOut ? "Đang đăng xuất…" : "Đăng xuất"}
            </button>
          </div>
        </div>
      </header>

      <main id="main-content" className="page" tabIndex={-1}>
        {logoutError ? <p className="auth-error" role="alert">Chưa đăng xuất được. Hãy thử lại.</p> : null}
        {account?.profileUnavailable ? (
          <p className="field-note" role="status">Hồ sơ Supabase chưa khả dụng. Đang dùng quyền Cư dân mặc định.</p>
        ) : null}
        {children}
      </main>
      <ChatWidget />
    </div>
  );
}
