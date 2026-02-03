import React, {useEffect} from 'react';
import { Navigate, useLocation } from 'react-router-dom';

export default function ProtectedRoute({ children, isAuthenticated }) {
    const location = useLocation();

    if (!isAuthenticated) {
        // Pasăm locația curentă ca state către Login
        return <Navigate to="/login" state={{ from: location }} replace />;
    }

    return children;
}
