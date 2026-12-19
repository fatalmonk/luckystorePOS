import type { ReactNode } from 'react';
import AuthContext, { previewAuthValue } from './AuthContext.preview-context';

export function AuthProvider({ children }: { children: ReactNode }) {
  return <AuthContext.Provider value={previewAuthValue}>{children}</AuthContext.Provider>;
}
