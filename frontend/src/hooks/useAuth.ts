/**
 * Authentication and RBAC session hook backed by FastAPI JWT endpoints.
 */

import { useCallback, useEffect, useState } from "react";
import {
  apiCall,
  AuthResponse,
  clearAuthToken,
  getAuthToken,
  setAuthToken,
  UserProfile,
  UserRole,
} from "../api";

export interface RegisterInput {
  readonly email: string;
  readonly password: string;
  readonly full_name: string;
  readonly organization: string;
  readonly role: UserRole;
}

/**
 * Manage persistent JWT session state, role-based quick login, registration, and logout.
 */
export function useAuth() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [initializing, setInitializing] = useState<boolean>(true);
  const [authLoading, setAuthLoading] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string>("");

  const refreshProfile = useCallback(async () => {
    const token = getAuthToken();
    if (!token) {
      setUser(null);
      setInitializing(false);
      return;
    }
    try {
      const profile = await apiCall<UserProfile>("/api/v1/auth/me");
      setUser(profile);
    } catch {
      clearAuthToken();
      setUser(null);
    } finally {
      setInitializing(false);
    }
  }, []);

  useEffect(() => {
    void refreshProfile();
  }, [refreshProfile]);

  const applyAuthSuccess = useCallback((res: AuthResponse) => {
    setAuthToken(res.access_token);
    setUser(res.user);
    setAuthError("");
  }, []);

  const login = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      setAuthLoading(true);
      setAuthError("");
      try {
        const res = await apiCall<AuthResponse>("/api/v1/auth/login", {
          method: "POST",
          body: JSON.stringify({ email, password }),
        });
        applyAuthSuccess(res);
        return true;
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : "Login failed");
        return false;
      } finally {
        setAuthLoading(false);
      }
    },
    [applyAuthSuccess]
  );

  const register = useCallback(
    async (payload: RegisterInput): Promise<boolean> => {
      setAuthLoading(true);
      setAuthError("");
      try {
        const res = await apiCall<AuthResponse>("/api/v1/auth/register", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        applyAuthSuccess(res);
        return true;
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : "Registration failed");
        return false;
      } finally {
        setAuthLoading(false);
      }
    },
    [applyAuthSuccess]
  );

  const demoLogin = useCallback(
    async (role: UserRole): Promise<boolean> => {
      setAuthLoading(true);
      setAuthError("");
      try {
        const res = await apiCall<AuthResponse>("/api/v1/auth/demo-login", {
          method: "POST",
          body: JSON.stringify({ role }),
        });
        applyAuthSuccess(res);
        return true;
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : "Demo sign-in failed");
        return false;
      } finally {
        setAuthLoading(false);
      }
    },
    [applyAuthSuccess]
  );

  const logout = useCallback(() => {
    clearAuthToken();
    setUser(null);
    setAuthError("");
  }, []);

  return {
    user,
    initializing,
    authLoading,
    authError,
    clearAuthError: () => setAuthError(""),
    login,
    register,
    demoLogin,
    logout,
    refreshProfile,
  };
}
