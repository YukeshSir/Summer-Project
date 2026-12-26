// src/utils/authUtils.ts

export interface StoredUser {
  id: string;
  email: string;
  username: string;
  role: string;
}


function decodeJwtPayload(token: string): { exp?: number; [key: string]: unknown } | null {
  try {
    const base64Url = token.split(".")[1];
    if (!base64Url) return null;

    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split("")
        .map((c) => "%" + c.charCodeAt(0).toString(16).padStart(2, "0"))
        .join("")
    );

    return JSON.parse(jsonPayload);
  } catch {
    return null;
  }
}


export function isAuthenticated(): boolean {
  const token = localStorage.getItem("token");
  if (!token) return false;

  const payload = decodeJwtPayload(token);


  if (!payload) {
    clearAuth();
    return false;
  }
  if (!payload.exp) {
    return true;
  }

  const isExpired = Date.now() >= payload.exp * 1000;
  if (isExpired) {
    clearAuth();
    return false;
  }

  return true;
}

export function getStoredUser(): StoredUser | null {
  const raw = localStorage.getItem("user");
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredUser;
  } catch {
    return null;
  }
}

export function clearAuth(): void {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
}

export function getDashboardPathForRole(role?: string): string {
  switch (role) {
    case "admin":
      return "/admin/dashboard";
    case "contractor":
      return "/ContractorDashboard";
    case "customer":
      return "/CustomerDashboard";
    default:
      return "/dashboard";
  }
}


export function safeRedirect(value: string | null | undefined, fallback = "/"): string {
  if (typeof value !== "string") return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return fallback;
  }
  return value;
}