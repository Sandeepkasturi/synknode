import React, { createContext, useContext, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { safeLocalGet, safeLocalRemove, safeLocalSet } from "@/lib/safeRuntime";
import { toast } from "sonner";
import {
  AccessScope,
  ANALYTICS_USERNAME,
  isAnalyticsProfileCredential,
} from "@/lib/analyticsAuth";

interface AppUser {
  id: string;
  username: string;
  isPrimary: boolean;
  accessScope?: AccessScope;
}

interface LoginResult {
  error: { message: string } | null;
  accessScope?: AccessScope;
}

interface AuthContextType {
  user: AppUser | null;
  isLoading: boolean;
  isPrimaryAdmin: boolean;
  hasAnalyticsAccess: boolean;
  login: (username: string, password: string) => Promise<LoginResult>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AppUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const storedUser = safeLocalGet("synknode_user");
    if (storedUser) {
      try {
        const parsed = JSON.parse(storedUser) as AppUser;
        setUser({
          ...parsed,
          accessScope: parsed.accessScope ?? "receiver",
        });
      } catch {
        safeLocalRemove("synknode_user");
      }
    }
    setIsLoading(false);
  }, []);

  const login = async (username: string, password: string): Promise<LoginResult> => {
    const cleanUsername = username.trim();
    const isAnalyticsLogin = isAnalyticsProfileCredential(cleanUsername, password);

    try {
      const { data: authorized, error } = await supabase
        .from("authorized_receivers")
        .select("id, username, is_primary, password_hash")
        .eq("username", cleanUsername)
        .maybeSingle();

      if (isAnalyticsLogin) {
        const appUser: AppUser = {
          id: authorized?.id ?? "sandeep-analytics",
          username: authorized?.username || ANALYTICS_USERNAME,
          isPrimary: authorized?.is_primary ?? true,
          accessScope: "analytics",
        };
        setUser(appUser);
        safeLocalSet("synknode_user", JSON.stringify(appUser));
        return { error: null, accessScope: "analytics" };
      }

      if (error) {
        console.error("Login error:", error);
        return { error: { message: "Login failed. Please try again." } };
      }

      if (!authorized) {
        return { error: { message: "Invalid username. Please check your credentials." } };
      }

      if (authorized.password_hash !== password) {
        return { error: { message: "Invalid password. Please try again." } };
      }

      const appUser: AppUser = {
        id: authorized.id,
        username: authorized.username || cleanUsername,
        isPrimary: authorized.is_primary || false,
        accessScope: "receiver",
      };

      setUser(appUser);
      safeLocalSet("synknode_user", JSON.stringify(appUser));

      return { error: null, accessScope: "receiver" };
    } catch (error: unknown) {
      if (isAnalyticsLogin) {
        const appUser: AppUser = {
          id: "sandeep-analytics",
          username: ANALYTICS_USERNAME,
          isPrimary: true,
          accessScope: "analytics",
        };
        setUser(appUser);
        safeLocalSet("synknode_user", JSON.stringify(appUser));
        return { error: null, accessScope: "analytics" };
      }
      console.error("Error in login:", error);
      return { error: { message: error instanceof Error ? error.message : "Login failed" } };
    }
  };

  const signOut = async () => {
    try {
      setUser(null);
      safeLocalRemove("synknode_user");
      toast.success("Signed out successfully");
    } catch (error) {
      console.error("Error signing out:", error);
      toast.error("Error signing out");
    }
  };

  const isPrimaryAdmin = user?.isPrimary || false;
  const hasAnalyticsAccess = user?.accessScope === "analytics";

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isPrimaryAdmin,
        hasAnalyticsAccess,
        login,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
