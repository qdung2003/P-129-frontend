import type { SVGProps } from "react";

export type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function iconProps(size: number) {
  return {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none" as const,
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
    focusable: false,
  };
}

export function ShieldIcon({ size = 20, ...props }: IconProps) {
  return (
    <svg {...iconProps(size)} {...props}>
      <path d="M12 3 5 6v5c0 4.5 2.8 7.8 7 10 4.2-2.2 7-5.5 7-10V6l-7-3Z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

export function FlameIcon({ size = 20, ...props }: IconProps) {
  return (
    <svg {...iconProps(size)} {...props}>
      <path d="M12 3c1.4 2.8.6 4.7-1 6.2-1.2 1.1-2 2.3-2 3.9a4 4 0 0 0 8 0c0-1.8-.7-3.2-2-4.5.2 1.6-.5 2.5-1.4 3 .8-2.9-.2-5.8-2.6-8.6Z" />
      <path d="M12 17.5c-1.1 0-2-.8-2-1.9 0-1.3 1.3-2.2 2-3.1.7.9 2 1.8 2 3.1 0 1.1-.9 1.9-2 1.9Z" />
    </svg>
  );
}

export function SmokeIcon({ size = 20, ...props }: IconProps) {
  return (
    <svg {...iconProps(size)} {...props}>
      <path d="M6 18h11a4 4 0 0 0 .7-7.9A6 6 0 0 0 6.2 8.3 4.5 4.5 0 0 0 6 18Z" />
      <path d="M8 21h8" />
    </svg>
  );
}

export function GasIcon({ size = 20, ...props }: IconProps) {
  return (
    <svg {...iconProps(size)} {...props}>
      <path d="M8 7h8v11a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V7Z" />
      <path d="M9 7V5h6v2" />
      <path d="M12 3v2" />
      <path d="M10 12h4" />
    </svg>
  );
}

export function DropletIcon({ size = 20, ...props }: IconProps) {
  return (
    <svg {...iconProps(size)} {...props}>
      <path d="M12 3s6 6.4 6 10.2A6 6 0 0 1 6 13.2C6 9.4 12 3 12 3Z" />
    </svg>
  );
}

export function BellIcon({ size = 20, ...props }: IconProps) {
  return (
    <svg {...iconProps(size)} {...props}>
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
      <path d="M10 21h4" />
    </svg>
  );
}

export function ArrowLeftIcon({ size = 20, ...props }: IconProps) {
  return (
    <svg {...iconProps(size)} {...props}>
      <path d="m15 18-6-6 6-6" />
    </svg>
  );
}

export function ClockIcon({ size = 20, ...props }: IconProps) {
  return (
    <svg {...iconProps(size)} {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

export function CheckIcon({ size = 20, ...props }: IconProps) {
  return (
    <svg {...iconProps(size)} {...props}>
      <path d="m5 12 4 4L19 6" />
    </svg>
  );
}

export function XIcon({ size = 20, ...props }: IconProps) {
  return (
    <svg {...iconProps(size)} {...props}>
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}

export function AlertTriangleIcon({ size = 20, ...props }: IconProps) {
  return (
    <svg {...iconProps(size)} {...props}>
      <path d="M10.3 3.9 2.6 17a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
      <path d="M12 9v4" />
      <path d="M12 17h.01" />
    </svg>
  );
}

export function RefreshIcon({ size = 20, ...props }: IconProps) {
  return (
    <svg {...iconProps(size)} {...props}>
      <path d="M20 12a8 8 0 1 1-2.3-5.6" />
      <path d="M20 4v5h-5" />
    </svg>
  );
}

export function HistoryIcon({ size = 20, ...props }: IconProps) {
  return (
    <svg {...iconProps(size)} {...props}>
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
      <path d="M3 3v5h5" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

export function UserIcon({ size = 20, ...props }: IconProps) {
  return (
    <svg {...iconProps(size)} {...props}>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </svg>
  );
}

export function WrenchIcon({ size = 20, ...props }: IconProps) {
  return (
    <svg {...iconProps(size)} {...props}>
      <path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18v3h3l6.3-6.3a4 4 0 0 0 5.4-5.4l-2.4 2.4-2.3-2.3 2.7-2.1Z" />
    </svg>
  );
}

export function InfoIcon({ size = 20, ...props }: IconProps) {
  return (
    <svg {...iconProps(size)} {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5" />
      <path d="M12 8h.01" />
    </svg>
  );
}

export function ChevronRightIcon({ size = 20, ...props }: IconProps) {
  return (
    <svg {...iconProps(size)} {...props}>
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}

export function ExternalLinkIcon({ size = 20, ...props }: IconProps) {
  return (
    <svg {...iconProps(size)} {...props}>
      <path d="M14 3h7v7" />
      <path d="M10 14 21 3" />
      <path d="M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5" />
    </svg>
  );
}

export function WifiOffIcon({ size = 20, ...props }: IconProps) {
  return (
    <svg {...iconProps(size)} {...props}>
      <path d="M2 2l20 20" />
      <path d="M8.5 8.5A10 10 0 0 1 21 8" />
      <path d="M5 12.5a14 14 0 0 1 4-2.5" />
      <path d="M8.5 16.5a5 5 0 0 1 7 0" />
      <path d="M12 20h.01" />
    </svg>
  );
}

export function LockIcon({ size = 20, ...props }: IconProps) {
  return (
    <svg {...iconProps(size)} {...props}>
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}

export function FilterIcon({ size = 20, ...props }: IconProps) {
  return (
    <svg {...iconProps(size)} {...props}>
      <path d="M4 6h16" />
      <path d="M7 12h10" />
      <path d="M10 18h4" />
    </svg>
  );
}

export function ActivityIcon({ size = 20, ...props }: IconProps) {
  return (
    <svg {...iconProps(size)} {...props}>
      <path d="M3 12h4l2.5-7 5 14 2.5-7h4" />
    </svg>
  );
}
