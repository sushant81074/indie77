import { createContext, useContext } from "react";

// While a casino layout shows its sign-in or register screen (features/auth/CasinoAuth.jsx), the
// panel's own shell is drawn behind it. This says what the shell's page area shows meanwhile:
// { kind: "dialog" } the home page (the form floats over it), or { kind: "page", node } that page.
export const AuthBackdrop = createContext(null);

export const useAuthBackdrop = () => useContext(AuthBackdrop);
