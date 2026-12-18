import { createContext, useContext, type ReactNode } from 'react';

const previewUser = { name: 'Preview Manager', role: 'admin' };

const AuthContext = createContext({
  user: previewUser,
  storeId: 'preview-store',
  signOut: () => undefined,
});

export function AuthProvider({ children }: { children: ReactNode }) {
  return <AuthContext.Provider value={{ user: previewUser, storeId: 'preview-store', signOut: () => undefined }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}

export default AuthContext;
