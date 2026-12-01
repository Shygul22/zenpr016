import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { getEncryptedItem, resetStorageSection, setEncryptedItem, StorageSection } from "@/lib/secureStorage";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { format } from "date-fns";
import { User, Mail, Calendar, ShieldCheck, Phone } from "lucide-react";

const Profile = () => {
  const { user, isAdmin } = useAuth();
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);

  const { data: profile, isLoading, isError, refetch } = useQuery({
    queryKey: ["profile", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user!.id)
        .maybeSingle();

      if (error) throw error;
      return data;
    },
  });

  useEffect(() => {
    if (profile) {
      setName(profile.name || "");
      setPhone(profile.phone || "");
    }
  }, [profile]);

  const handleUpdate = async () => {
    if (!user) return;
    setIsUpdating(true);

    const { data: updatedProfile, error } = await supabase
      .from("profiles")
      .update({ name, phone, updated_at: new Date().toISOString() })
      .eq("id", user.id)
      .select()
      .maybeSingle();

    setIsUpdating(false);
    if (error) {
      toast.error(error.message);
    } else {
      if (updatedProfile) {
        localStorage.setItem("custom_user", JSON.stringify(updatedProfile));
        const cached = await getEncryptedItem<{
          user: unknown;
          isAdmin: boolean;
          status: string | null;
          rejectionReason: string | null;
        }>("auth_cache");
        if (cached) {
          await setEncryptedItem("auth_cache", { ...cached, user: updatedProfile });
        }
      }
      toast.success("Profile updated successfully");
      queryClient.invalidateQueries({ queryKey: ["profile", user.id] });
    }
  };

  const handleChangePassword = async () => {
    if (!user) return;
    if (!password) {
      toast.error("Password cannot be empty");
      return;
    }
    if (password.length < 6) {
      toast.error("Password must be at least 6 characters long");
      return;
    }
    if (password !== confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }

    setIsUpdatingPassword(true);
    const { error } = await supabase
      .from("profiles")
      .update({ password, updated_at: new Date().toISOString() })
      .eq("id", user.id);

    setIsUpdatingPassword(false);
    if (error) {
      toast.error(error.message);
    } else {
      toast.success("Password updated successfully!");
      setPassword("");
      setConfirmPassword("");
    }
  };


  if (isLoading && !user) {
    return (
      <div className="min-h-screen">
        <main className="container py-10 flex justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </main>
      </div>
    );
  }

  if (isError && !profile && !user) {
    return (
      <div className="min-h-screen">
        <main className="container py-10 text-center space-y-3">
          <h2 className="text-xl font-bold">Unable to load profile</h2>
          <Button onClick={() => refetch()}>Retry</Button>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted/30 pb-20 md:pb-0">
      <main className="container py-10 max-w-2xl px-4">
        <h1 className="text-3xl font-bold font-serif tracking-tight mb-8">My Profile</h1>

        <div className="space-y-6">
          <Card className="overflow-hidden border-none shadow-lg">
            <div className="h-24 bg-primary/10 flex items-end justify-center pb-0">
               <div className="h-20 w-20 rounded-full bg-background border-4 border-background -mb-8 flex items-center justify-center shadow-md">
                <User className="h-10 w-10 text-primary" />
              </div>
            </div>
            <CardHeader className="pt-12 text-center pb-2">
              <CardTitle className="text-2xl font-serif">{profile?.name || "Administrator"}</CardTitle>
              <CardDescription className="flex items-center justify-center gap-1">
                {isAdmin ? (
                  <Badge variant="outline" className="gap-1 border-primary/20 bg-primary/5 text-primary">
                    <ShieldCheck className="h-3 w-3" /> Administrator
                  </Badge>
                ) : (
                  "Student Member"
                )}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6 pb-8">
              <div className="grid gap-4 pt-4">
                <div className="flex items-center gap-3 text-muted-foreground bg-muted/40 p-3 rounded-lg">
                  <Mail className="h-4 w-4" />
                  <div className="flex-1">
                    <p className="text-xs font-semibold text-foreground/70 uppercase">Email Address</p>
                    <p className="text-sm">{profile?.email}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 text-muted-foreground bg-muted/40 p-3 rounded-lg">
                  <Phone className="h-4 w-4" />
                  <div className="flex-1">
                    <p className="text-xs font-semibold text-foreground/70 uppercase">Mobile Number</p>
                    <p className="text-sm">{profile?.phone || "Not provided"}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 text-muted-foreground bg-muted/40 p-3 rounded-lg">
                  <Calendar className="h-4 w-4" />
                  <div className="flex-1">
                    <p className="text-xs font-semibold text-foreground/70 uppercase">Member Since</p>
                    <p className="text-sm">{format(new Date(profile?.created_at || new Date()), "MMMM d, yyyy")}</p>
                  </div>
                </div>
              </div>

              <div className="space-y-4 pt-4 border-t">
                <h3 className="text-sm font-semibold text-foreground/80 uppercase tracking-wider">Update Details</h3>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="name">Display Name</Label>
                    <Input 
                      id="name" 
                      value={name} 
                      onChange={(e) => setName(e.target.value)} 
                      placeholder="Enter your full name"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="phone">Mobile Number</Label>
                    <Input 
                      id="phone" 
                      value={phone} 
                      onChange={(e) => setPhone(e.target.value)} 
                      placeholder="e.g. +1234567890"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-4 pt-4 border-t">
                <h3 className="text-sm font-semibold text-foreground/80 uppercase tracking-wider">Change Password</h3>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="new-password">New Password</Label>
                    <Input 
                      id="new-password" 
                      type="password"
                      value={password} 
                      onChange={(e) => setPassword(e.target.value)} 
                      placeholder="Enter new password (min. 6 chars)"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="confirm-password">Confirm Password</Label>
                    <Input 
                      id="confirm-password" 
                      type="password"
                      value={confirmPassword} 
                      onChange={(e) => setConfirmPassword(e.target.value)} 
                      placeholder="Confirm your new password"
                    />
                  </div>
                  <Button 
                    onClick={handleChangePassword} 
                    className="w-full mt-2" 
                    variant="outline"
                    disabled={isUpdatingPassword || !password || password !== confirmPassword}
                  >
                    {isUpdatingPassword ? "Updating..." : "Update Password"}
                  </Button>
                </div>
              </div>
            </CardContent>

            <CardFooter className="bg-muted/30 border-t py-4">
              <Button 
                onClick={handleUpdate} 
                className="w-full" 
                disabled={isUpdating || (name === (profile?.name || "") && phone === (profile?.phone || ""))}
              >
                {isUpdating ? "Saving..." : "Save Changes"}
              </Button>
            </CardFooter>
          </Card>

          {/* Local Storage Section Reset */}
          <Card className="border-none shadow-lg">
            <CardHeader>
              <CardTitle className="text-lg font-serif">Local Storage & Cache</CardTitle>
              <CardDescription>
                Reset individual local storage sections if you experience stale data or playback issues.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-2.5 sm:grid-cols-2">
              {(
                [
                  { section: "video_resume", label: "Reset Video Resume Times" },
                  { section: "rate_limits", label: "Reset Login Rate Limits" },
                  { section: "auth", label: "Reset Auth Cache & Sign Out" },
                  { section: "all", label: "Reset All Local Storage" },
                ] as { section: StorageSection; label: string }[]
              ).map(({ section, label }) => (
                <Button
                  key={section}
                  type="button"
                  variant={section === "all" ? "destructive" : "outline"}
                  size="sm"
                  onClick={() => {
                    const count = resetStorageSection(section);
                    queryClient.clear();
                    toast.success(`${label} (${count} ${count === 1 ? "item" : "items"} cleared)`);
                    if (section === "auth" || section === "all") {
                      window.location.href = "/login";
                    }
                  }}
                >
                  {label}
                </Button>
              ))}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
};

// Helper inside the same file for simplicity since it's used once
const Badge = ({ children, variant, className }: { children: React.ReactNode, variant?: string, className?: string }) => (
  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${className}`}>
    {children}
  </span>
);

export default Profile;
