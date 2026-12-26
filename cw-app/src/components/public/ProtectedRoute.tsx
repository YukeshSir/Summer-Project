import { Navigate, Outlet } from "react-router-dom";

interface ProtectedRouteProps {
  allowedRoles?: string[]; // e.g. ["customer"], ["admin"], leave undefined to allow any logged-in user
}

const ProtectedRoute = ({ allowedRoles }: ProtectedRouteProps) => {
  const token = localStorage.getItem("token");
  const userRaw = localStorage.getItem("user");

  // Not logged in at all -> bounce to login
  if (!token || !userRaw) {
    return <Navigate to="/login" replace />;
  }

  // Logged in, but check role if this route is restricted to specific roles
  if (allowedRoles) {
    try {
      const user = JSON.parse(userRaw);
      if (!allowedRoles.includes(user.role)) {
        return <Navigate to="/login" replace />;
      }
    } catch {
      // Corrupted localStorage data -> treat as logged out
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      return <Navigate to="/login" replace />;
    }
  }

  // Token (and role, if checked) is valid -> render the nested route
  return <Outlet />;
};

export default ProtectedRoute;