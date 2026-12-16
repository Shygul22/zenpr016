import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { getFastCookie, removeFastCookie, setFastCookie } from "@/lib/cookieCache";
import { getEncryptedItem, removeEncryptedItem, resetStorageSection, setEncryptedItem } from "@/lib/secureStorage";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

export interface UserProfile {
  id: string;
  user_id?: string | null;
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  status?: string | null;
  rejection_reason?: string | null;
  [key: string]: unknown;
}

type AuthResult = { data: UserProfile | null; error: Error | null };

type AuthContextType = {
  session: Session | null;
  user: UserProfile | null;
  isAdmin: boolean;
  status: string | null;
  rejectionReason: string | null;
  loading: boolean;
  signOut: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signUp: (name: string, email: string, password: string, phone?: string) => Promise<AuthResult>;
  signInWithGoogle: () => Promise<{ error: Error | null }>;
  refreshProfile: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType>({
  session: null,
  user: null,
  isAdmin: false,
  status: null,
  rejectionReason: null,
  loading: true,
  signOut: async () => { },
  signIn: async () => ({ data: null, error: new Error("Not implemented") }),
  signUp: async () => ({ data: null, error: new Error("Not implemented") }),
  signInWithGoogle: async () => ({ error: new Error("Not implemented") }),
  refreshProfile: async () => { },
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const queryClient = useQueryClient();
  const getInitialStoredUser = (): UserProfile | null => {
    try {
      const raw = localStorage.getItem("custom_user");
      if (!raw) return null;
      const parsed = JSON.parse(raw) as UserProfile | null;
      if (!parsed || typeof parsed !== "object" || typeof parsed.id !== "string" || !parsed.id) {
        localStorage.removeItem("custom_user");
        return null;
      }
      return parsed;
    } catch {
      localStorage.removeItem("custom_user");
      return null;
    }
  };

  const initialUser = getInitialStoredUser();
  const initialRoleCookie = getFastCookie("ott_is_admin");
  const initialStatusCookie = getFastCookie("ott_status");

  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<UserProfile | null>(initialUser);
  const [isAdmin, setIsAdmin] = useState(initialRoleCookie === "1");
  const [status, setStatus] = useState<string | null>(initialStatusCookie || (initialUser?.status ?? null));
  const [rejectionReason, setRejectionReason] = useState<string | null>(initialUser?.rejection_reason ?? null);
  const [loading, setLoading] = useState(!initialUser);

  const checkAdmin = useCallback(async (profile: UserProfile, skipProfileQuery = false) => {
    // Run role lookup (and profile status lookup only when needed) in parallel
    const [{ data: roles, error: rolesError }, profileResult] = await Promise.all([
      supabase.from("user_roles").select("role").eq("user_id", profile.id),
      skipProfileQuery
        ? Promise.resolve({ data: null, error: null })
        : supabase.from("profiles").select("status, rejection_reason").eq("id", profile.id).maybeSingle(),
    ]);

    const profileData = profileResult.data;
    // Preserve existing cached admin/status on transient network errors instead of silently demoting
    const isUserAdmin = rolesError
      ? getFastCookie("ott_is_admin") === "1"
      : !!roles?.some(r => r.role === 'admin');
    setIsAdmin(isUserAdmin);

    const resolvedStatus = profileData
      ? (isUserAdmin ? "approved" : (profileData.status || "pending"))
      : (isUserAdmin ? "approved" : (profile.status || getFastCookie("ott_status") || "pending"));
    const resolvedReason = profileData?.rejection_reason ?? profile.rejection_reason ?? null;

    setStatus(resolvedStatus);
    setRejectionReason(resolvedReason);

    setFastCookie("ott_is_admin", isUserAdmin ? "1" : "0");
    if (resolvedStatus) setFastCookie("ott_status", resolvedStatus);

    await setEncryptedItem("auth_cache", {
      user: profile,
      isAdmin: isUserAdmin,
      status: resolvedStatus,
      rejectionReason: resolvedReason,
    });
  }, []);

  const syncProfile = useCallback(async (profile: UserProfile | null, skipProfileQuery = false) => {
    setUser(profile);
    if (profile) {
      await checkAdmin(profile, skipProfileQuery);
    } else {
      setIsAdmin(false);
      setStatus(null);
      setRejectionReason(null);
      removeFastCookie("ott_is_admin");
      removeFastCookie("ott_status");
      removeEncryptedItem("auth_cache");
    }
  }, [checkAdmin]);

  const resolveGoogleSessionProfile = useCallback(async (authSession: Session) => {
    const cleanEmail = authSession.user.email?.trim().toLowerCase();
    if (!cleanEmail) {
      await syncProfile(null);
      return;
    }

    // 1. Check if a profile already exists for this email (case-insensitive to preserve existing accounts)
    const { data: existingProfile, error: lookupError } = await supabase
      .from("profiles")
      .select("*")
      .ilike("email", cleanEmail)
      .limit(1)
      .maybeSingle();

    if (lookupError) {
      console.error("Error looking up existing profile for Google user:", lookupError);
      return;
    }

    if (existingProfile) {
      const previousStored = localStorage.getItem("custom_user");
      if (previousStored) {
        try {
          const prev = JSON.parse(previousStored) as { id?: string };
          if (prev.id && prev.id !== existingProfile.id) {
            queryClient.clear();
          }
        } catch {
          queryClient.clear();
        }
      }
      localStorage.setItem("custom_user", JSON.stringify(existingProfile));
      await syncProfile(existingProfile, true);
      return;
    }

    // 2. First-time Google sign-in: create profile linked to Supabase Auth user
    const metadataName =
      (authSession.user.user_metadata?.full_name as string | undefined) ||
      (authSession.user.user_metadata?.name as string | undefined) ||
      cleanEmail.split("@")[0];

    const { data: newProfile, error: insertError } = await supabase
      .from("profiles")
      .insert({
        id: authSession.user.id,
        user_id: authSession.user.id,
        name: metadataName,
        email: cleanEmail,
        password: "",
        phone: authSession.user.phone || null,
        status: "approved",
      })
      .select()
      .maybeSingle();

    if (insertError) {
      console.error("Error creating profile for Google user:", insertError);
      return;
    }

    if (newProfile) {
      const { data: defaultCourses } = await supabase
        .from("courses")
        .select("id")
        .eq("is_default", true);

      if (defaultCourses && defaultCourses.length > 0) {
        const enrollments = defaultCourses.map((course) => ({
          user_id: newProfile.id,
          course_id: course.id,
        }));
        await supabase
          .from("enrollments")
          .upsert(enrollments, { onConflict: "user_id,course_id" });
      }

      localStorage.setItem("custom_user", JSON.stringify(newProfile));
      await syncProfile(newProfile, true);
    }
  }, [syncProfile, queryClient]);

  useEffect(() => {
    let isMounted = true;

    const initAuth = async () => {
      try {
        // 1. Start cache hydration and live session check in parallel
        const cachePromise = getEncryptedItem<{
          user: UserProfile;
          isAdmin: boolean;
          status: string | null;
          rejectionReason: string | null;
        }>("auth_cache");

        const sessionPromise = supabase.auth.getSession().catch(() => ({ data: { session: null } }));
        const timeoutPromise = new Promise<{ data: { session: null } }>((resolve) =>
          setTimeout(() => resolve({ data: { session: null } }), 3500)
        );

        const cachedAuth = await cachePromise;
        if (isMounted && cachedAuth?.user) {
          setUser(cachedAuth.user);
          setIsAdmin(!!cachedAuth.isAdmin);
          setStatus(cachedAuth.status);
          setRejectionReason(cachedAuth.rejectionReason);
          setLoading(false);
        }

        // 2. Refresh live session & profile in background (with 3.5s timeout guard)
        const { data: { session: activeSession } } = await Promise.race([
          sessionPromise,
          timeoutPromise,
        ]);

        if (!isMounted) return;

        if (activeSession) {
          setSession(activeSession);
          await resolveGoogleSessionProfile(activeSession);
          return;
        }

        const storedUser = localStorage.getItem("custom_user");
        if (storedUser) {
          const parsedUser = JSON.parse(storedUser) as UserProfile | null;
          if (!parsedUser || typeof parsedUser !== "object" || typeof parsedUser.id !== "string" || !parsedUser.id) {
            localStorage.removeItem("custom_user");
            await syncProfile(null);
            return;
          }
          const { data: profile, error: profileError } = await supabase
            .from("profiles")
            .select("*")
            .eq("id", parsedUser.id)
            .maybeSingle();

          if (profile) {
            localStorage.setItem("custom_user", JSON.stringify(profile));
            await syncProfile(profile, true);
          } else if (!profileError) {
            // Only clear local session if profile is confirmed missing, not on transient network errors
            localStorage.removeItem("custom_user");
            await syncProfile(null);
          }
        } else if (!cachedAuth?.user) {
          await syncProfile(null);
        }
      } catch (err) {
        console.error("Error initializing auth:", err);
        if (!localStorage.getItem("custom_user")) {
          await syncProfile(null);
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    initAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, nextSession) => {
        if (!isMounted || event === "INITIAL_SESSION") return;
        try {
          setSession(nextSession);
          if (nextSession) {
            await resolveGoogleSessionProfile(nextSession);
          } else if (event === "SIGNED_OUT") {
            localStorage.removeItem("custom_user");
            removeEncryptedItem("auth_cache");
            await syncProfile(null);
          }
        } catch (err) {
          console.error("Error handling auth state change:", err);
        } finally {
          if (isMounted) setLoading(false);
        }
      }
    );

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [resolveGoogleSessionProfile, syncProfile]);

  const signIn = async (identifier: string, password: string) => {
    try {
      const cleanIdentifier = identifier.trim();
      if (!cleanIdentifier || !password) {
        return { data: null, error: new Error("Please enter both username/email and password") };
      }

      const isEmail = cleanIdentifier.includes("@");
      const query = supabase
        .from("profiles")
        .select("*")
        .eq("password", password);

      const { data: profile, error } = await (isEmail
        ? query.ilike("email", cleanIdentifier.toLowerCase())
        : query.ilike("name", cleanIdentifier)
      )
        .limit(1)
        .maybeSingle();

      if (error) {
        return { data: null, error };
      }

      if (!profile) {
        return { data: null, error: new Error("Invalid username/email or password") };
      }

      localStorage.setItem("custom_user", JSON.stringify(profile));
      await syncProfile(profile, true);

      return { data: profile, error: null };
    } catch (err: unknown) {
      return { data: null, error: err instanceof Error ? err : new Error("Sign in failed") };
    }
  };

  const signUp = async (name: string, email: string, password: string, phone?: string) => {
    try {
      const cleanEmail = email.trim().toLowerCase();
      // Check if user with email already exists
      const { data: existingUser } = await supabase
        .from("profiles")
        .select("id")
        .eq("email", cleanEmail)
        .maybeSingle();

      if (existingUser) {
        return { data: null, error: new Error("User with this email already exists") };
      }

      const uuid = crypto.randomUUID();
      const { data: newProfile, error } = await supabase
        .from("profiles")
        .insert({
          id: uuid,
          user_id: uuid,
          name: name.trim(),
          email: cleanEmail,
          password,
          phone: phone?.trim() || null,
          status: "approved",
        })
        .select()
        .maybeSingle();

      if (error) {
        return { data: null, error };
      }

      if (newProfile) {
        // Auto-enroll in default courses if any are set
        const { data: defaultCourses } = await supabase
          .from("courses")
          .select("id")
          .eq("is_default", true);

        if (defaultCourses && defaultCourses.length > 0) {
          const enrollments = defaultCourses.map(course => ({
            user_id: uuid,
            course_id: course.id
          }));

          await supabase
            .from("enrollments")
            .upsert(enrollments, { onConflict: 'user_id,course_id' });
        }
      }

      localStorage.setItem("custom_user", JSON.stringify(newProfile));
      await syncProfile(newProfile, true);

      return { data: newProfile, error: null };
    } catch (err: unknown) {
      return { data: null, error: err instanceof Error ? err : new Error("Sign up failed") };
    }
  };

  const signInWithGoogle = async () => {
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/`,
          queryParams: {
            prompt: "select_account",
          },
        },
      });
      return { error: error ? new Error(error.message) : null };
    } catch (err: unknown) {
      return { error: err instanceof Error ? err : new Error("Google sign-in failed") };
    }
  };

  const signOut = async () => {
    // Clear local auth state immediately so logout is instant and works even offline
    resetStorageSection("auth");
    resetStorageSection("rate_limits");
    removeFastCookie("ott_is_admin");
    removeFastCookie("ott_status");
    localStorage.removeItem("ott_pending_checkout");
    setSession(null);
    await syncProfile(null);
    queryClient.clear();

    try {
      await Promise.race([
        supabase.auth.signOut(),
        new Promise((resolve) => setTimeout(resolve, 2500)),
      ]);
    } catch (error) {
      console.error("Error during remote signOut:", error);
    }

    toast.success("Logged out successfully!");
  };


  const refreshProfile = useCallback(async () => {
    if (!user?.id) return;
    const { data: latest } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();
    if (latest) {
      localStorage.setItem("custom_user", JSON.stringify(latest));
      await syncProfile(latest, true);
    }
  }, [user?.id, syncProfile]);

  return (
    <AuthContext.Provider value={{ session, user, isAdmin, status, rejectionReason, loading, signOut, signIn, signUp, signInWithGoogle, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
};

