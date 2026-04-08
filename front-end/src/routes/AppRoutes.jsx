import { BrowserRouter as Router, Routes, Route, Outlet } from 'react-router-dom';
import React, { Suspense, lazy } from 'react';
import ProtectedRoute from './ProtectedRoute';
import { useAuth } from '../hooks/useAuth';
import { LayoutProvider } from '../contexts/LayoutContext';

const HomePage = lazy(() => import('../pages/HomePage'));
const LoginPage = lazy(() => import('../pages/LoginPage'));
const TermsPage = lazy(() => import('../pages/TermsPage'));
const PrivacyPolicyPage = lazy(() => import('../pages/PrivacyPolicyPage'));
const DashboardPage = lazy(() => import('../pages/DashboardPage'));
const SettingsPage = lazy(() => import('../pages/SettingsPage'));
const InstructionsPage = lazy(() => import('../pages/InstructionsPage'));
const SupportPage = lazy(() => import('../pages/SupportPage'));
const SuggestionsPage = lazy(() => import('../pages/SuggestionsPage'));
const StatisticsPage = lazy(() => import('../pages/StatisticsPage'));
const ProjectAnalysisPage = lazy(() => import('../pages/ProjectAnalysisPage'));
const AuditLogs = lazy(() => import('../pages/AuditLogs'));
const AdminPage = lazy(() => import('../pages/AdminPage'));
const AiPromptPage = lazy(() => import('../pages/AiPromptPage'));

// const InvitePage = lazy(() => import('../pages/InvitePage'));
function PageLoader() {
    return (
        <div className="fixed inset-0 bg-black text-white flex items-center justify-center">
            <div className="flex flex-col items-center gap-4">
                <div className="w-12 h-12 border-4 border-purple-500 border-t-transparent rounded-full animate-spin"></div>
                <div className="text-lg font-medium text-purple-400">Loading...</div>
            </div>
        </div>
    );
}

function AuthenticatedLayout() {
    return (
        <LayoutProvider>
            <Outlet />
        </LayoutProvider>
    );
}

function AppRoutes() {
    const { isAuthenticated, loading } = useAuth();

    // const showSuccessToast = (message) => {
    //     alert(message);
    // };
    //
    // const handleLoginWithInvite = ({ mode, inviteToken }) => {
    //     if (mode === 'signup') {
    //         window.location.href = `/login?mode=signup&invite=${inviteToken}`;
    //     } else {
    //         window.location.href = `/login?mode=login&invite=${inviteToken}`;
    //     }
    // };
    if (loading) {
        return <PageLoader />;
    }

    return (
        <Router>
            <Suspense fallback={<PageLoader />}>
                <Routes>
                    <Route path="/" element={<HomePage />} />
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/terms" element={<TermsPage />} />
                    <Route path="/privacy" element={<PrivacyPolicyPage />} />
                    {/*<Route*/}
                    {/*    path="/invite"*/}
                    {/*    element={*/}
                    {/*        <InvitePage*/}
                    {/*            theme="dark"*/}
                    {/*            user={user}*/}
                    {/*            onLogin={handleLoginWithInvite}*/}
                    {/*            onError={showErrorToast}*/}
                    {/*            onSuccess={showSuccessToast}*/}
                    {/*        />*/}
                    {/*    }*/}
                    {/*/>*/}
                    <Route element={<AuthenticatedLayout />}>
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
                            path="/support"
                            element={
                                <ProtectedRoute isAuthenticated={isAuthenticated}>
                                    <SupportPage />
                                </ProtectedRoute>
                            }
                        />
                        <Route
                            path="/suggestions"
                            element={
                                <ProtectedRoute isAuthenticated={isAuthenticated}>
                                    <SuggestionsPage />
                                </ProtectedRoute>
                            }
                        />
                        <Route
                            path="/statistics"
                            element={
                                <ProtectedRoute isAuthenticated={isAuthenticated}>
                                    <StatisticsPage />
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

                        {/* Admin routes */}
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
                    </Route>
                </Routes>
            </Suspense>
        </Router>
    );
}

export default AppRoutes;