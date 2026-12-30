import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  changePasswordWithBackend,
  fetchCurrentBackendSession,
  getStoredSandboxSession,
  isDemoAuthEnabled,
  joinOrganizationDemo,
  joinOrganizationWithBackend,
  loginWithBackend,
  loginSuperAdminWithBackend,
  registerIndividualWithBackend,
  registerOrganizationDemo,
  signInWithDemo,
  signOutBackend,
  switchPortalWithBackend,
} from '../services/authService';
import { ROLES, getDashboardPathForRole, getRoleMeta, normalizeRoleCode } from '../config/roles';
import { hasAnyPermission, hasPermission } from '../config/permissions';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [initializing, setInitializing] = useState(true);
  const [isLoading, setIsLoading] = useState(false);

  // Restore real HTTP-only backend session first; preserve session on transient 429 rate limits
  useEffect(() => {
    let active = true;
    fetchCurrentBackendSession()
      .then((backendSession) => {
        if (active) setSession(backendSession);
      })
      .catch((err) => {
        if (!active) return;
        if (err?.status === 429) return;
        const sandbox = getStoredSandboxSession();
        if (sandbox?.user) {
          setSession({
            ...sandbox,
            user: { ...sandbox.user, role: normalizeRoleCode(sandbox.user.role) },
          });
        }
      })
      .finally(() => {
        if (active) setInitializing(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async ({ identifier, password, rememberMe = true }) => {
    setIsLoading(true);
    try {
      const nextSession = await loginWithBackend({ identifier, password, rememberMe });
      setSession(nextSession);
      return nextSession;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loginSuperAdmin = useCallback(async ({ identifier, password, rememberMe = true }) => {
    setIsLoading(true);
    try {
      const nextSession = await loginSuperAdminWithBackend({
        identifier,
        password,
        rememberMe,
      });
      setSession(nextSession);
      return nextSession;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loginDemo = useCallback(async (options = {}) => {
    setIsLoading(true);
    try {
      const nextSession = await signInWithDemo(options);
      setSession(nextSession);
      return nextSession;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const changePassword = useCallback(async (payload) => {
    setIsLoading(true);
    try {
      const data = await changePasswordWithBackend(payload);
      if (data.user) {
        setSession((prev) =>
          prev
            ? {
                ...prev,
                user: { ...data.user, role: normalizeRoleCode(data.user.role) },
              }
            : prev
        );
      }
      return data;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const registerIndividual = useCallback(async (payload) => {
    setIsLoading(true);
    try {
      return await registerIndividualWithBackend(payload);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const joinOrganizationByInvite = useCallback(async (inviteCode) => {
    setIsLoading(true);
    try {
      const data = await joinOrganizationWithBackend(inviteCode);
      if (data.user) {
        setSession((prev) =>
          prev
            ? {
                ...prev,
                user: { ...data.user, role: normalizeRoleCode(data.user.role) },
              }
            : prev
        );
      }
      return data;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const registerOrganization = useCallback(async (payload) => {
    setIsLoading(true);
    try {
      return await registerOrganizationDemo(payload);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const joinOrganization = useCallback(async (payload) => {
    setIsLoading(true);
    try {
      return await joinOrganizationDemo(payload);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    await signOutBackend();
    setSession(null);
  }, []);

  const switchPortal = useCallback(async (targetPortal) => {
    const res = await switchPortalWithBackend(targetPortal);
    if (res?.user) {
      setSession((prev) =>
        prev
          ? {
              ...prev,
              portal: res.portal,
              user: { ...res.user, role: normalizeRoleCode(res.user.role) },
            }
          : prev
      );
    }
    return res;
  }, []);

  const role = normalizeRoleCode(session?.user?.role);
  const roleMeta = role ? getRoleMeta(role) : null;
  const dashboardPath = role ? getDashboardPathForRole(role) : '/login';
  const isBackendSession = session?.authMode === 'backend';

  const can = useCallback(
    (permission) => {
      if (!role) return false;
      if (isBackendSession && Array.isArray(session?.user?.permissions)) {
        return (
          role === ROLES.SUPER_ADMIN ||
          session.user.permissions.includes(permission)
        );
      }
      return hasPermission(role, permission);
    },
    [role, isBackendSession, session]
  );

  const canAny = useCallback(
    (permissions) => permissions.some((p) => can(p)) || (role ? hasAnyPermission(role, permissions) : false),
    [can, role]
  );

  const value = useMemo(
    () => ({
      session,
      user: session?.user || null,
      role,
      roleMeta,
      dashboardPath,
      initializing,
      isAuthenticated: Boolean(session?.user),
      isBackendSession,
      isDemoSession: session?.authMode === 'sandbox',
      isDemoAuthEnabled: isDemoAuthEnabled(),
      isLoading,
      can,
      canAny,
      login,
      loginSuperAdmin,
      loginDemo,
      changePassword,
      registerIndividual,
      registerOrganization,
      joinOrganization,
      joinOrganizationByInvite,
      switchPortal,
      logout,
      ROLES,
    }),
    [
      session,
      role,
      roleMeta,
      dashboardPath,
      initializing,
      isBackendSession,
      isLoading,
      can,
      canAny,
      login,
      loginSuperAdmin,
      loginDemo,
      changePassword,
      registerIndividual,
      registerOrganization,
      joinOrganization,
      joinOrganizationByInvite,
      switchPortal,
      logout,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
