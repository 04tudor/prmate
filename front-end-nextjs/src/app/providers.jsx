"use client";

import { ThemeProvider } from "@/contexts/ThemeContext";
import { LayoutProvider } from "@/contexts/LayoutContext";

export default function Providers({ children }) {
  return (
    <ThemeProvider>
      <LayoutProvider>{children}</LayoutProvider>
    </ThemeProvider>
  );
}