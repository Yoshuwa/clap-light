import { createContext, PropsWithChildren, useContext } from 'react';

const ThemeContext = createContext<'dark'>('dark');

export function GluestackUIProvider({ children }: PropsWithChildren<{ mode?: 'dark' }>) {
  return <ThemeContext.Provider value="dark">{children}</ThemeContext.Provider>;
}

export const useGluestackTheme = () => useContext(ThemeContext);
