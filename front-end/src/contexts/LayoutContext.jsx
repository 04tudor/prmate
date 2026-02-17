import React, { createContext, useContext, useState } from 'react';

const LayoutContext = createContext(null);

export function LayoutProvider({ children }) {
    const [sidebarOpen, setSidebarOpen] = useState(true);

    return (
        <LayoutContext.Provider value={{ sidebarOpen, setSidebarOpen }}>
            {children}
        </LayoutContext.Provider>
    );
}

export function useLayout() {
    const ctx = useContext(LayoutContext);
    if (!ctx) throw new Error('useLayout must be used inside LayoutProvider');
    return ctx;
}