import { api } from "./client.js";
import type { CurrentUser, Role } from "../auth/AuthContext.js";

// F-14 User Profile & Password Change — docs/sprints/sprint-3/F-14-password-change.md §3.
export interface MeResponse {
  id: number;
  username: string;
  role: Role;
  sessionStartedAt: string;
  sessionExpiresAt: string;
}

export function getMe(): Promise<MeResponse> {
  return api<MeResponse>("/api/auth/me");
}

export function changePassword(currentPassword: string, newPassword: string): Promise<CurrentUser> {
  return api<CurrentUser>("/api/auth/change-password", {
    method: "POST",
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}
