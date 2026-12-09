import { useState } from "react";
import { Link, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext.js";

export function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logout();
      navigate("/login", { replace: true });
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <>
      <nav className="navbar navbar-expand ymom-navbar">
        <div className="container flex-wrap gap-2">
          <Link className="navbar-brand ymom-brand" to="/">
            <span className="ymom-brand-icon" aria-hidden="true">
              <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.1"
              >
                <rect x="2" y="5" width="20" height="14" rx="3" />
                <path d="M16 12h4" />
              </svg>
            </span>
            YourMoneyOurMoney
          </Link>
          {user && (
            <div className="d-flex align-items-center gap-2">
              <span className="ymom-user-pill">
                <span className="ymom-user-avatar" aria-hidden="true">
                  {user.username.slice(0, 1)}
                </span>
                <span className="ymom-user-name">{user.username}</span>
              </span>
              <Link className="btn btn-outline-secondary btn-sm" to="/profile">
                Profile
              </Link>
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm"
                disabled={loggingOut}
                onClick={() => void handleLogout()}
              >
                Log out
              </button>
            </div>
          )}
        </div>
      </nav>
      <main className="container py-4">
        <Outlet />
      </main>
    </>
  );
}
