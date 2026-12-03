import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { changePassword, getMe } from "../api/auth.js";
import { homePathFor, useAuth } from "../auth/AuthContext.js";
import { ErrorAlert, Loading, useLoad } from "../components/Feedback.js";

// F-14 §5 Profile & Change password — available to both USER and ADMIN.
export function ProfilePage() {
  const { user } = useAuth();
  const { data: me, error: loadError } = useLoad(getMe);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState<unknown>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  const newLengthInvalid = newPassword.length > 0 && (newPassword.length < 8 || newPassword.length > 128);
  const newSpacesOnly = newPassword.length > 0 && newPassword.trim().length === 0;
  const newSameAsCurrent =
    currentPassword.length > 0 && newPassword.length > 0 && newPassword === currentPassword;
  const mismatch = confirmPassword.length > 0 && confirmPassword !== newPassword;

  const canSubmit =
    currentPassword.length > 0 &&
    newPassword.length >= 8 &&
    newPassword.length <= 128 &&
    newPassword.trim().length > 0 &&
    newPassword !== currentPassword &&
    confirmPassword === newPassword &&
    !saving;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setSaving(true);
    setSubmitError(null);
    setSavedMessage(null);
    try {
      await changePassword(currentPassword, newPassword);
      setSavedMessage("Password changed. Other devices have been signed out.");
    } catch (err) {
      setSubmitError(err);
    } finally {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSaving(false);
    }
  }

  const backHref = user ? homePathFor(user.role) : "/";
  const backLabel = user?.role === "ADMIN" ? "Back to users" : "Back to the dashboard";

  return (
    <section className="mx-auto" style={{ maxWidth: "34rem" }}>
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <h1 className="h3 mb-0">Profile</h1>
        <Link to={backHref} className="btn btn-outline-secondary btn-sm">
          {backLabel}
        </Link>
      </div>

      <ErrorAlert error={loadError} />
      {!me && !loadError && <Loading />}
      {me && (
        <div className="card mb-4">
          <div className="card-body">
            <div className="d-flex align-items-center justify-content-between mb-2">
              <span className="fw-semibold">{me.username}</span>
              <span className="badge text-bg-secondary">{me.role}</span>
            </div>
            <p className="text-body-secondary small mb-0">
              Signed in at {new Date(me.sessionStartedAt).toLocaleString()} · session ends at{" "}
              {new Date(me.sessionExpiresAt).toLocaleString()}
            </p>
          </div>
        </div>
      )}

      <div className="card">
        <div className="card-body">
          <h2 className="h5 mb-3">Change password</h2>
          {savedMessage && (
            <div className="alert alert-success" role="status">
              {savedMessage}
            </div>
          )}
          <ErrorAlert error={submitError} />
          <form onSubmit={(e) => void handleSubmit(e)}>
            <div className="mb-3">
              <label htmlFor="profile-current-password" className="form-label">
                Current password
              </label>
              <input
                id="profile-current-password"
                type="password"
                className="form-control"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
            </div>

            <div className="mb-3">
              <label htmlFor="profile-new-password" className="form-label">
                New password
              </label>
              <input
                id="profile-new-password"
                type="password"
                className={`form-control${newLengthInvalid || newSpacesOnly || newSameAsCurrent ? " is-invalid" : ""}`}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
              {newSpacesOnly && <div className="invalid-feedback">Password cannot be only spaces.</div>}
              {!newSpacesOnly && newLengthInvalid && (
                <div className="invalid-feedback">Use 8 to 128 characters.</div>
              )}
              {newSameAsCurrent && (
                <div className="invalid-feedback">
                  New password must be different from the current password.
                </div>
              )}
            </div>

            <div className="mb-3">
              <label htmlFor="profile-confirm-password" className="form-label">
                Confirm new password
              </label>
              <input
                id="profile-confirm-password"
                type="password"
                className={`form-control${mismatch ? " is-invalid" : ""}`}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
              {mismatch && <div className="invalid-feedback">New passwords do not match.</div>}
            </div>

            <button type="submit" className="btn btn-primary" disabled={!canSubmit}>
              {saving ? "Saving..." : "Save"}
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
