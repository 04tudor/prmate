"use client";

import { useCallback, useEffect, useState } from "react";
import { getUserInfo } from "@/api/user";
import { trackAuthEventFromUrl, trackPendingLoginConversion } from "@/lib/loginConversionTracking";

export function useAuth() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);

  const refreshAuth = useCallback(async () => {
    setLoading(true);

    try {
      const userData = await getUserInfo();
      if (userData && userData.username) {
        setIsAuthenticated(true);
        setUser(userData);
        const trackedFromUrl = trackAuthEventFromUrl();
        if (!trackedFromUrl) {
          trackPendingLoginConversion();
        }
      } else {
        setIsAuthenticated(false);
        setUser(null);
      }
    } catch {
      setIsAuthenticated(false);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAuth();
  }, [refreshAuth]);

  return { isAuthenticated, loading, user, refreshAuth };
}
