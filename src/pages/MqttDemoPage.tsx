import { useState } from "react";
import { getApartmentReadings } from "../api/client";
import { DropletIcon, FlameIcon, GasIcon, SmokeIcon } from "../components/icons";
import { SensorCard } from "../components/SensorCard";
import { InlineNotice } from "../components/states";
import { usePolling } from "../hooks/usePolling";
import { ALL_POSITIONS, formatDateTime, formatNumber, isTelemetryStale, positionName } from "../lib/format";
import { AppLink } from "../router";
import { useRole } from "../state/role";

const sensors = [
  { key: "nhiet_do", label: "Nhiệt độ", unit: "°C", Icon: FlameIcon },
  { key: "khoi", label: "Khói", unit: "ppm", Icon: SmokeIcon },
  { key: "gas", label: "Gas", unit: "%LEL", Icon: GasIcon },
  { key: "nuoc", label: "Mực nước", unit: "cm", Icon: DropletIcon },
] as const;

export function MqttDemoPage() {
  const { apartment, isBql } = useRole();
  // Backend chỉ trả số đo căn của cư dân; BQL xem được mọi vị trí.
  const positions = isBql ? ALL_POSITIONS : [apartment];
  const [position, setPosition] = useState(apartment);
  // Số đo MQTT đi vào backend qua /telemetry/mqtt; đọc lại như dashboard (cần phiên đăng nhập).
  const { data, error, loading, refresh } = usePolling(getApartmentReadings, 5000);
  const reading = data?.find((row) => row.can_ho === position);
  const live = !error && reading && !isTelemetryStale(reading.thoi_gian);

  return (
    <div>
      <AppLink href="/" className="btn btn--secondary btn--sm">Về dashboard</AppLink>
      <h1>Demo MQTT</h1>
      <p>Số đo mô phỏng cho mục đích trình diễn.</p>
      <label>
        Vị trí{" "}
        <select value={position} onChange={(event) => setPosition(event.target.value)}>
          {positions.map((value) => <option key={value} value={value}>{positionName(value)}</option>)}
        </select>
      </label>
      {loading ? <p role="status">Đang chờ dữ liệu MQTT…</p> : null}
      {!loading && !live ? (
        <InlineNotice tone="warning" title="Chưa nhận được bản tin Demo mới" actionLabel="Thử lại" onAction={refresh} />
      ) : null}
      {live ? <p>Cập nhật {formatDateTime(reading.thoi_gian)}</p> : null}
      <div className="sensor-grid">
        {sensors.map(({ key, label, unit, Icon }) => (
          <SensorCard key={key} label={label} value={formatNumber(live ? reading[key] : null, 2)} unit={unit} icon={<Icon />} />
        ))}
      </div>
    </div>
  );
}
