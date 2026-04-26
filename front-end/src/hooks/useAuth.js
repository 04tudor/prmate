import { useState, useEffect } from 'react';
import { getUserInfo } from '../api/user';
import { trackPendingLoginConversion } from '../utils/loginConversionTracking';

export function useAuth() {
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [loading, setLoading] = useState(true);
    const [user, setUser] = useState(null);

    useEffect(() => {
        async function checkAuth() {
            try {
                const userData = await getUserInfo();
                if (userData && userData.username) {
                    setIsAuthenticated(true);
                    setUser(userData);
                    trackPendingLoginConversion();
                } else {
                    setIsAuthenticated(false);
                    setUser(null);
                }
            } catch (err) {
                setIsAuthenticated(false);
                setUser(null);

            } finally {
                setLoading(false);
            }
        }
        checkAuth();
    }, []);

    return { isAuthenticated, loading, user };
}