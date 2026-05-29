// ── AuthContext ───────────────────────────────────────────
// Auth now hits the real Express/MongoDB backend.
// Falls back to localStorage if the server is unreachable.
import React, { createContext, useContext, useReducer, useEffect } from "react";
import type { AuthState, User, LoginPayload, RegisterPayload } from "../types";
import { api } from "../utils/api";
import { registerForPushNotifications } from "../utils/notifications";
import { disconnectSocket } from "../hooks/useSocket";

interface ExtendedAuthState extends AuthState {
  isInitialized: boolean;
  isNewUser: boolean;
}

type AuthAction =
  | { type: "LOGIN_SUCCESS"; payload: { user: User; token: string; isNewUser?: boolean } }
  | { type: "LOGOUT" }
  | { type: "INIT_DONE" }
  | { type: "UPDATE_USER"; payload: User }
  | { type: "CLEAR_NEW_USER" };

interface AuthContextType extends ExtendedAuthState {
  login:           (payload: LoginPayload) => Promise<void>;
  register:        (payload: RegisterPayload) => Promise<void>;
  logout:          () => void;
  updateUser:      (user: User) => void;
  clearNewUser:    () => void;
  changePassword:  (oldPw: string, newPw: string) => Promise<void>;
}

// ── Helpers ───────────────────────────────────────────────
function saveSession(user: User, token: string, isNewUser = false) {
  localStorage.setItem("ft_token",   token);
  localStorage.setItem("ft_user",    JSON.stringify(user));
  localStorage.setItem("ft_session", JSON.stringify({ user, token, isNewUser }));
}
function clearSession() {
  ["ft_token","ft_user","ft_session"].forEach(k => localStorage.removeItem(k));
}
function getSession(): { user: User; token: string; isNewUser?: boolean } | null {
  try { return JSON.parse(localStorage.getItem("ft_session") || "null"); } catch { return null; }
}

// ── Reducer ───────────────────────────────────────────────
function reducer(state: ExtendedAuthState, action: AuthAction): ExtendedAuthState {
  switch (action.type) {
    case "LOGIN_SUCCESS":
      return { ...state, user: action.payload.user, token: action.payload.token,
               isAuthenticated: true, isLoading: false, isInitialized: true,
               isNewUser: action.payload.isNewUser ?? false };
    case "LOGOUT":
      return { user: null, token: null, isAuthenticated: false,
               isLoading: false, isInitialized: true, isNewUser: false };
    case "INIT_DONE":
      return { ...state, isLoading: false, isInitialized: true };
    case "UPDATE_USER":
      return { ...state, user: action.payload };
    case "CLEAR_NEW_USER":
      return { ...state, isNewUser: false };
    default:
      return state;
  }
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, {
    user: null, token: null, isLoading: true,
    isAuthenticated: false, isInitialized: false, isNewUser: false,
  });

  // ── On mount: restore session ────────────────────────────────────
  useEffect(() => {
    const session = getSession();
    if (session?.token) { verifyToken(session.token); }
    else { dispatch({ type: "INIT_DONE" }); }
  }, []);

  async function verifyToken(token: string) {
    try {
      const data = await api.get<{ user: User }>("/auth/me",
        AbortSignal.timeout(5000));
      if (data.user) {
        // Check if profile is complete to decide isNewUser
        const profileComplete = !!localStorage.getItem(`ft_profile_${data.user._id}`);
        const isNew = !profileComplete;
        saveSession(data.user, token, isNew);
        dispatch({ type: "LOGIN_SUCCESS",
          payload: { user: data.user, token, isNewUser: isNew } });
        setTimeout(() => registerForPushNotifications(), 2000);
        return;
      }
    } catch {
      // Backend offline — use cached session
      const cached = getSession();
      if (cached?.user) {
        dispatch({ type: "LOGIN_SUCCESS",
          payload: { user: cached.user, token, isNewUser: false } });
        return;
      }
    }
    clearSession();
    dispatch({ type: "LOGOUT" });
  }

  // ── Register ──────────────────────────────────────────────
  const register = async (payload: RegisterPayload): Promise<void> => {
    const data = await api.post<{ token: string; user: User }>("/auth/register", payload);
    saveSession(data.user, data.token, true);
    dispatch({ type: "LOGIN_SUCCESS", payload: { user: data.user, token: data.token, isNewUser: true } });
    setTimeout(() => registerForPushNotifications(), 1500);
  };

  // ── Login ──────────────────────────────────────────────
  const login = async (payload: LoginPayload): Promise<void> => {
    const data = await api.post<{ token: string; user: User }>("/auth/login", payload);
    saveSession(data.user, data.token, false);
    dispatch({ type: "LOGIN_SUCCESS", payload: { user: data.user, token: data.token, isNewUser: false } });
    // Register device for push notifications (non-blocking)
    setTimeout(() => registerForPushNotifications(), 1500);
  };



  const logout = (): void => {
    disconnectSocket();
    clearSession();
    dispatch({ type: "LOGOUT" });
  };

  const updateUser = (user: User): void => {
    const token = state.token || "";
    saveSession(user, token, false);
    dispatch({ type: "UPDATE_USER", payload: user });
    // Sync to backend (fire and forget)
    api.put("/profile", { name: user.name }).catch(() => {});
  };

  const clearNewUser = (): void => {
    const s = getSession();
    if (s) saveSession(s.user, s.token, false);
    dispatch({ type: "CLEAR_NEW_USER" });
  };

  const changePassword = async (oldPw: string, newPw: string): Promise<void> => {
    await api.put("/profile/password", { oldPassword: oldPw, newPassword: newPw });
  };

  return (
    <AuthContext.Provider value={{ ...state, login, register, logout, updateUser, clearNewUser, changePassword }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
