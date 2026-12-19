import { createContext, useContext } from 'react';

export const previewUser = { name: 'Preview Manager', role: 'admin' };

export const previewAuthValue = {
  user: previewUser,
  storeId: 'preview-store',
  signOut: () => undefined,
};

const AuthContext = createContext(previewAuthValue);

export function useAuth() {
  return useContext(AuthContext);
}

export default AuthContext;
