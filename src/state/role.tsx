import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Role } from "../api/types";
import { DEFAULT_APARTMENT } from "../api/client";
import type { UserProfile } from "./auth";

interface RoleContextValue {
  role: Role;
  isBql: boolean;
  apartment: string;
  setApartment: (apartment: string) => void;
}

const RoleContext = createContext<RoleContextValue | null>(null);

export function RoleProvider({ children, profile }: { children: ReactNode; profile: UserProfile | null }) {
  // Khớp backend src/api/auth.py: chỉ role "admin" là Ban quản lý; "user" là cư dân.
  const isBql = profile?.role?.trim().toLowerCase() === "admin";
  const role: Role = isBql ? "bql" : "cu_dan";
  const [apartment, setApartment] = useState(profile?.apartment?.trim() || DEFAULT_APARTMENT);

  const value = useMemo(
    () => ({ role, isBql, apartment, setApartment }),
    [role, isBql, apartment],
  );

  return <RoleContext.Provider value={value}>{children}</RoleContext.Provider>;
}

export function useRole(): RoleContextValue {
  const context = useContext(RoleContext);
  if (!context) throw new Error("useRole must be used inside RoleProvider");
  return context;
}
