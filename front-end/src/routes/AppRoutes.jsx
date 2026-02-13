import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import LoginPage from '../pages/LoginPage';
import HomePage from '../pages/HomePage';
import DashboardPage from '../pages/DashboardPage';
import InstructionsPage from '../pages/InstructionsPage';
import SettingsPage from '../pages/SettingsPage';
import AuditLogs from '../pages/AuditLogs';
import AiPromptPage from '../pages/AiPromptPage';
import ProtectedRoute from './ProtectedRoute';
import { useAuth } from '../hooks/useAuth';
import { useEffect } from 'react';
import ProjectAnalysisPage from "../pages/ProjectAnalysisPage";
import AdminPage from "../pages/AdminPage";

function AppRoutes() {
    const { isAuthenticated, loading } = useAuth();

    useEffect(() => {
        document.title = 'Code Review Hub';
    }, []);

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

                <Route
                    path="/dashboard"
                    element={
                        <ProtectedRoute isAuthenticated={isAuthenticated}>
                            <DashboardPage />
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
                    path="/instructions"
                    element={
                        <ProtectedRoute isAuthenticated={isAuthenticated}>
                            <InstructionsPage />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/project-analysis"
                    element={
                        <ProtectedRoute isAuthenticated={isAuthenticated}>
                            <ProjectAnalysisPage />
                        </ProtectedRoute>
                    }
                />

                <Route
                    path="/admin/audit"
                    element={
                        <ProtectedRoute
                            isAuthenticated={isAuthenticated}
                            requiredRole="ROLE_SUPER_ADMIN"
                            redirectTo="/dashboard"
                            showAccessDenied={true}
                        >
                            <AuditLogs />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/administration"
                    element={
                        <ProtectedRoute
                            isAuthenticated={isAuthenticated}
                            requiredRole="ROLE_SUPER_ADMIN"
                            redirectTo="/dashboard"
                            showAccessDenied={true}
                        >
                            <AdminPage />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/admin/prompt"
                    element={
                        <ProtectedRoute
                            isAuthenticated={isAuthenticated}
                            requiredRole="ROLE_SUPER_ADMIN"
                            redirectTo="/dashboard"
                            showAccessDenied={true}
                        >
                            <AiPromptPage />
                        </ProtectedRoute>
                    }
                />
            </Routes>
        </Router>
    );
}

export default AppRoutes;