import { Navigate, Outlet } from "react-router-dom";

import { useIsAuthenticated } from "@/stores/session-store";

// Signed-in users only; everyone else goes to the login screen.
export function RequireAuth() {
  const isAuthenticated = useIsAuthenticated();
  return isAuthenticated ? <Outlet /> : <Navigate replace to="/login" />;
}

// Login/registration screens; signed-in users go back to the lobby.
export function GuestOnly() {
  const isAuthenticated = useIsAuthenticated();
  return isAuthenticated ? <Navigate replace to="/" /> : <Outlet />;
}
