// Preview-only shim: the shell-preview Vite alias swaps the whole
// AuthContext module for this file, so it must re-export both the provider
// component and the useAuth hook, mirroring AuthContext.tsx.
/* eslint-disable react-refresh/only-export-components */
export { AuthProvider } from './AuthContext.preview-provider';
export { useAuth } from './AuthContext.preview-context';
export { default } from './AuthContext.preview-context';
