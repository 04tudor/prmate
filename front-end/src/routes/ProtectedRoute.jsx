import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';


export default function ProtectedRoute({
                                           children,
                                           isAuthenticated,
                                           requiredRole = null,
                                           redirectTo = '/dashboard',
                                           showAccessDenied = true
                                       }) {
    const location = useLocation();
    const { user } = useAuth();

    if (!isAuthenticated) {
        return <Navigate to="/login" state={{ from: location }} replace />;
    }

    if (requiredRole && user) {
        const hasRequiredRole = user.hasRole && user.hasRole(requiredRole);

        if (!hasRequiredRole) {
            if (showAccessDenied) {
                return (
                    <div className="fixed inset-0 bg-black text-white flex items-center justify-center">
                        <div className="text-center max-w-md px-6">
                            <div className="mb-6">
                                <svg
                                    className="w-24 h-24 mx-auto text-red-500 mb-4"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                                    />
                                </svg>
                            </div>
                            <h2 className="text-3xl font-bold text-red-500 mb-4">Access Denied</h2>
                            <p className="text-gray-400 mb-2">
                                You don't have permission to access this page.
                            </p>
                            <p className="text-sm text-gray-500 mb-6">
                                Required role: <span className="font-mono text-purple-400">{requiredRole.replace('ROLE_', '')}</span>
                            </p>
                            <div className="flex items-center justify-center space-x-2 text-sm text-gray-500">
                                <div className="animate-spin rounded-full h-4 w-4 border-2 border-purple-600 border-t-transparent"></div>
                                <span>Redirecting to dashboard...</span>
                            </div>
                            <Navigate to={redirectTo} replace state={{ accessDenied: true, requiredRole }} />
                        </div>
                    </div>
                );
            } else {
                return <Navigate to={redirectTo} replace state={{ accessDenied: true, requiredRole }} />;
            }
        }
    }

    return children;
}