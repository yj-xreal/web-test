// components/NewHeader/NewHeaderContext.tsx
'use client';

import { createContext, useContext, useState, useMemo } from 'react';

type HeaderTheme = 'dark' | 'light' | 'transparent';

const NewHeaderContext = createContext<{
  theme: HeaderTheme;
  setTheme: (t: HeaderTheme) => void;
  hidden: boolean;
  setHidden: (hidden: boolean) => void;
} | null>(null);

export function NewHeaderProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<HeaderTheme>('light');
  const [hidden, setHidden] = useState(false);

  const value = useMemo(() => ({ theme, setTheme, hidden, setHidden }), [theme, hidden]);

  return <NewHeaderContext.Provider value={value}>{children}</NewHeaderContext.Provider>;
}

export const useNewHeader = () => {
  const ctx = useContext(NewHeaderContext);
  if (!ctx) throw new Error('useNewHeader must be used within NewHeaderProvider');
  return ctx;
};
