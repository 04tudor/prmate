import { useState, useEffect } from 'react';
import { getUserInfo } from '../api/user';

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