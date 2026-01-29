import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import LoginPage from '../pages/LoginPage';
import HomePage from '../pages/HomePage';
import UserPage from '../pages/UserPage';
import CreatePrPage from '../pages/CreatePrPage';
import SettingsPage from '../pages/SettingsPage';
import AuditLogs from '../pages/AuditLogs';
import AiPromptPage from '../pages/AiPromptPage';
import ProtectedRoute from './ProtectedRoute';
import { useAuth } from '../hooks/useAuth';
import { useEffect } from 'react';

function AppRoutes() {
    const { isAuthenticated, loading } = useAuth();

    useEffect(() => {
        document.title = 'Code Review Hub';
    }, []);

    // Show loading screen while checking authentication
    if (loading) {
        return (
            <div className="fixed inset-0 bg-black text-white flex items-center justify-center">
                <div className="animate-pulse text-3xl font-bold">Loading...</div>
            </div>
        );
    }

    return (
        <Router>
            <Routes>
                {/* Public routes */}
                <Route path="/" element={<HomePage />} />
                <Route path="/login" element={<LoginPage />} />

                {/* Protected routes */}
                <Route
                    path="/user"
                    element={
                        <ProtectedRoute isAuthenticated={isAuthenticated}>
                            <UserPage />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/settings"
                    element={
                        <ProtectedRoute isAuthenticated={isAuthenticated}>
                            <SettingsPage />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/admin/audit"
                    element={
                        <ProtectedRoute isAuthenticated={isAuthenticated}>
                            <AuditLogs />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/admin/prompt"
                    element={
                        <ProtectedRoute isAuthenticated={isAuthenticated}>
                            <AiPromptPage />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/create-pr"
                    element={
                        <ProtectedRoute isAuthenticated={isAuthenticated}>
                            <CreatePrPage />
                        </ProtectedRoute>
                    }
                />
            </Routes>
        </Router>
    );
}

export default AppRoutes;