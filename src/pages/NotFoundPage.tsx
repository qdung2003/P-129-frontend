import { EmptyState } from "../components/states";
import { AppLink } from "../router";

export function NotFoundPage() {
  return (
    <EmptyState
      title="Không tìm thấy trang"
      message="Đường dẫn không tồn tại trong dashboard SentinelIoT."
      action={
        <AppLink href="/" className="btn btn--secondary">
          Về tổng quan
        </AppLink>
      }
    />
  );
}
