// Light mode removed — app is dark-only
import React, { createContext, useContext } from "react";
interface ThemeContextType { darkMode: boolean; toggleTheme: () => void; }
const ThemeContext = createContext<ThemeContextType>({ darkMode: true, toggleTheme: () => {} });
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  // Ensure body never has light-mode class
  React.useEffect(() => { document.body.classList.remove("light-mode"); }, []);
  return <ThemeContext.Provider value={{ darkMode: true, toggleTheme: () => {} }}>{children}</ThemeContext.Provider>;
}
export function useTheme() { return useContext(ThemeContext); }
