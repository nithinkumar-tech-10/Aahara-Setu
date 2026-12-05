"use client";

import { createContext, useContext, useEffect, useReducer } from "react";
import { useRouter } from "next/navigation";
import { getProfile, logout as apiLogout } from "@/lib/api";

const initialState = {
  user: null,
  loading: true,
};

function reducer(state, action) {
  switch (action.type) {
    case "SET_USER":
      return { user: action.user, loading: false };
    case "LOGOUT":
      return { user: null, loading: false };
    default:
      return state;
  }
}

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, initialState);

  useEffect(() => {
    let active = true;
    const pathRole =
      typeof window !== "undefined" && window.location.pathname.startsWith("/receiver")
        ? "receiver"
        : typeof window !== "undefined" && window.location.pathname.startsWith("/provider")
        ? "provider"
        : undefined;
    getProfile(pathRole)
      .then((profile) => {
        if (active) dispatch({ type: "SET_USER", user: profile });
      })
      .catch(() => {
        if (active) dispatch({ type: "SET_USER", user: null });
      });
    return () => {
      active = false;
    };
  }, []);

  function setUser(user) {
    dispatch({ type: "SET_USER", user });
  }

  async function signOut(role) {
    await apiLogout(role || state.user?.role);
    dispatch({ type: "LOGOUT" });
  }

  return (
    <AuthContext.Provider value={{ ...state, setUser, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}

export function RoleGuard({ requiredRole, children }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && (!user || user.role !== requiredRole)) {
      router.replace(`/${requiredRole}/login`);
    }
  }, [loading, user, requiredRole, router]);

  if (loading || !user || user.role !== requiredRole) {
    return (
      <div className="min-h-screen bg-bg-alt flex items-center justify-center p-6">
        <div className="saas-card p-6 max-w-sm w-full text-center space-y-2">
          <div className="h-5 w-32 bg-grey-light rounded mx-auto animate-pulse" />
          <p className="text-xs text-secondary">Checking portal session...</p>
        </div>
      </div>
    );
  }

  return children;
}
