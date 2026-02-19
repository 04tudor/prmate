import React from 'react';
import HeaderComponent from './HeaderComponent';
import SideBarMenu from './SideBarMenu';
import { useLayout } from '../contexts/LayoutContext';

/**
 *
 * use:
 *   <AppLayout user={user} theme={theme} onThemeChange={setTheme} onError={setError}>
 *       <main>...</main>
 *       <footer>...</footer>
 *   </AppLayout>
 */
export default function AppLayout({ user, theme, onThemeChange, onError, children }) {
    const { sidebarOpen, setSidebarOpen } = useLayout();

    return (
        <div className="min-h-screen">
            <SideBarMenu
                user={user}
                theme={theme}
                isOpen={sidebarOpen}
                onToggle={setSidebarOpen}
                onThemeChange={onThemeChange}
            />

            <div
                className="flex flex-col min-h-screen transition-all duration-300 ease-in-out"
                style={{ marginLeft: sidebarOpen ? '288px' : '0px' }}
            >
                <HeaderComponent
                    user={user}
                    theme={theme}
                    onError={onError}
                    sidebarOpen={sidebarOpen}
                    onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
                />

                <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
                    {children}
                </div>
            </div>
        </div>
    );
}