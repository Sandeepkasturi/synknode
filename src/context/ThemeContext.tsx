import React, { createContext, useContext, useEffect, useState } from "react";
import { safeLocalGet, safeLocalSet } from "@/lib/safeRuntime";

type Theme = "light" | "dark";

interface ThemeContextType {
  theme: Theme;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

function syncPwaSystemChrome(theme: Theme) {
  const bgColor = theme === "dark" ? "#09090B" : "#FAFAFA";
  document.documentElement.classList.remove("light", "dark");
  document.documentElement.classList.add(theme);
  document.documentElement.style.backgroundColor = bgColor;
  document.documentElement.style.colorScheme = theme;
  if (document.body) {
    document.body.style.backgroundColor = bgColor;
  }

  // Keep Android / iOS / desktop PWA top & bottom system chrome blended seamlessly into canvas
  const metaList = document.querySelectorAll('meta[name="theme-color"]');
  metaList.forEach((meta) => {
    meta.setAttribute("content", bgColor);
  });
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setTheme] = useState<Theme>(() => {
    const saved = safeLocalGet("synknode-theme-v2");
    return saved === "dark" || saved === "light" ? saved : "light";
  });

  useEffect(() => {
    safeLocalSet("synknode-theme-v2", theme);
    syncPwaSystemChrome(theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within ThemeProvider");
  }
  return context;
};
