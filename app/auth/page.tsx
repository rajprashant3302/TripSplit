"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, KeyRound, LogOut, Sparkles, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState, ErrorState, SkeletonCard, ThemeToggle } from "@/components/ui-kit";
import {
  signInAsGuest,
  signInWithEmail,
  signOutUser,
  signUpWithEmail,
  syncUserProfile,
  updateUserProfile,
  type UserProfile,
} from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/client";
import type { Tables } from "@/lib/supabase/database.types";
import { isSupabaseConfigured } from "@/lib/supabase/env";

const AVATAR_COLORS = ["#4F46E5", "#FF6B4A", "#10B981", "#F59E0B", "#0EA5E9", "#EC4899"];

export default function AuthPage() {
  const [loading, setLoading] = React.useState(true);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const [profile, setProfile] = React.useState<UserProfile | null>(null);
  const [trips, setTrips] = React.useState<Array<Tables<"trips">>>([]);

  // Sign up fields
  const [signupName, setSignupName] = React.useState("");
  const [signupEmail, setSignupEmail] = React.useState("");
  const [signupPassword, setSignupPassword] = React.useState("");
  const [signupUpi, setSignupUpi] = React.useState("");
  const [verificationSent, setVerificationSent] = React.useState(false);

  // Sign in fields
  const [signinEmail, setSigninEmail] = React.useState("");
  const [signinPassword, setSigninPassword] = React.useState("");

  // Guest fields
  const [guestName, setGuestName] = React.useState("");

  // Profile edit fields
  const [editName, setEditName] = React.useState("");
  const [editColor, setEditColor] = React.useState("#4F46E5");
  const [editUpi, setEditUpi] = React.useState("");

  const loadAccount = React.useCallback(async () => {
    setErrorMessage(null);
    if (!isSupabaseConfigured()) {
      setErrorMessage(
        "Supabase environment variables are not configured yet. Update .env and restart the dev server."
      );
      setLoading(false);
      return;
    }

    try {
      const supabase = createClient();
      const {
        data: { user },
        error: userErr,
      } = await supabase.auth.getUser();

      if (userErr && userErr.name !== "AuthSessionMissingError") {
        throw new Error(userErr.message);
      }

      if (!user) {
        setProfile(null);
        setTrips([]);
        setLoading(false);
        return;
      }

      let { data: existingProfile } = await supabase
        .from("users")
        .select("*")
        .eq("id", user.id)
        .maybeSingle();

      if (!existingProfile) {
        existingProfile = await syncUserProfile(user);
      }

      setProfile(existingProfile);
      setEditName(existingProfile.display_name);
      setEditColor(existingProfile.avatar_color);
      setEditUpi(existingProfile.upi_id ?? "");

      const { data: userTrips } = await supabase
        .from("trips")
        .select("*")
        .order("created_at", { ascending: false });

      setTrips(userTrips ?? []);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Failed to load account");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadAccount();
  }, [loadAccount]);

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setVerificationSent(false);
    try {
      const res = await signUpWithEmail({
        email: signupEmail,
        password: signupPassword,
        displayName: signupName,
        upiId: signupUpi,
      });
      if (res.needsEmailVerification) {
        setVerificationSent(true);
        toast.success("Account created! Check your inbox to confirm your email.");
      } else {
        toast.success("Welcome to TripSplit!");
        await loadAccount();
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Sign up failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await signInWithEmail({ email: signinEmail, password: signinPassword });
      toast.success("Signed in!");
      await loadAccount();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Sign in failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleGuestSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await signInAsGuest({ displayName: guestName });
      toast.success("Guest session started!");
      await loadAccount();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Guest sign in failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSubmitting(true);
    try {
      const updated = await updateUserProfile(profile.id, {
        displayName: editName,
        avatarColor: editColor,
        upiId: editUpi,
      });
      setProfile(updated);
      toast.success("Profile saved to users table");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update profile");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    setSubmitting(true);
    try {
      await signOutUser();
      setProfile(null);
      setTrips([]);
      toast.success("Signed out");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Sign out failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface text-ink">
      <header className="sticky top-0 z-20 border-b border-border bg-surface-elevated/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4">
          <div className="flex items-center gap-3">
            <Button variant="outline" size="icon" asChild>
              <Link href="/" aria-label="Back to home">
                <ArrowLeft className="h-4 w-4" />
              </Link>
            </Button>
            <div>
              <h1 className="text-base font-bold text-ink">TripSplit Account</h1>
              <p className="text-xs text-muted-foreground">Synced with Supabase Auth &amp; users</p>
            </div>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto max-w-3xl px-4 py-8 focus:outline-none"
      >
        {loading ? (
          <div className="space-y-4">
            <SkeletonCard variant="card" />
            <SkeletonCard variant="row" />
          </div>
        ) : errorMessage ? (
          <ErrorState
            title="Authentication unavailable"
            message={errorMessage}
            onRetry={() => {
              setLoading(true);
              void loadAccount();
            }}
          />
        ) : profile ? (
          <div className="space-y-6">
            <section className="rounded-sheet border border-border bg-surface-elevated p-5 shadow-soft">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span
                    className="inline-flex h-12 w-12 items-center justify-center rounded-pill text-sm font-bold text-white"
                    style={{ backgroundColor: profile.avatar_color }}
                  >
                    {profile.display_name.slice(0, 2).toUpperCase()}
                  </span>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg font-bold text-ink">{profile.display_name}</h2>
                      <Badge variant={profile.is_anonymous ? "warning" : "positive"}>
                        {profile.is_anonymous ? "Guest" : "Verified"}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {profile.email ?? "Anonymous traveler session"}
                    </p>
                  </div>
                </div>

                <Button variant="outline" onClick={handleSignOut} disabled={submitting}>
                  <LogOut className="h-4 w-4" />
                  Sign out
                </Button>
              </div>

              <form
                onSubmit={handleProfileSave}
                className="mt-6 space-y-4 border-t border-border pt-5"
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="edit-name">Display name</Label>
                    <Input
                      id="edit-name"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-upi">Default UPI ID (for settlements)</Label>
                    <Input
                      id="edit-upi"
                      placeholder="name@okicici"
                      value={editUpi}
                      onChange={(e) => setEditUpi(e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Avatar color</Label>
                  <div className="flex flex-wrap gap-2">
                    {AVATAR_COLORS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setEditColor(hex)}
                        aria-label={`Select color ${hex}`}
                        className={`h-11 w-11 rounded-pill border-2 transition-transform ${
                          editColor === hex
                            ? "scale-105 border-ink ring-2 ring-primary"
                            : "border-transparent"
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>

                <Button type="submit" disabled={submitting}>
                  Save profile
                </Button>
              </form>
            </section>

            <section className="space-y-3">
              <h2 className="text-base font-bold text-ink">Your Trips</h2>
              {trips.length === 0 ? (
                <EmptyState
                  icon={<Users className="h-6 w-6" />}
                  title="No trips joined yet"
                  description="Create a new trip or join one with a 6-character invite code from the home screen."
                  action={
                    <Button asChild>
                      <Link href="/">Go to Home</Link>
                    </Button>
                  }
                />
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {trips.map((t) => (
                    <div
                      key={t.id}
                      className="rounded-card border border-border bg-surface-elevated p-4 shadow-soft"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-bold text-ink">{t.name}</h3>
                        <Badge variant={t.status === "open" ? "positive" : "secondary"}>
                          {t.status}
                        </Badge>
                      </div>
                      <p className="mt-1 font-mono text-xs text-muted-foreground">
                        Code: {t.join_code}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        ) : (
          <div className="rounded-sheet border border-border bg-surface-elevated p-5 shadow-soft sm:p-6">
            <div className="mb-5 flex items-center gap-2.5">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-card bg-primary/10 text-primary">
                <Sparkles className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-lg font-bold text-ink">Sign up or join as a guest</h2>
                <p className="text-xs text-muted-foreground">
                  Every account syncs directly to the{" "}
                  <code className="font-mono">public.users</code> table.
                </p>
              </div>
            </div>

            {verificationSent ? (
              <div className="mb-5 flex items-start gap-3 rounded-card border border-positive/30 bg-positive/10 p-4 text-sm text-ink">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-positive" />
                <div>
                  <p className="font-semibold">Confirmation email sent</p>
                  <p className="text-xs text-muted-foreground">
                    Click the verification link in your email, then return here to sign in.
                  </p>
                </div>
              </div>
            ) : null}

            <Tabs defaultValue="signup">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="signup">Sign up</TabsTrigger>
                <TabsTrigger value="signin">Sign in</TabsTrigger>
                <TabsTrigger value="guest">Guest</TabsTrigger>
              </TabsList>

              <TabsContent value="signup">
                <form onSubmit={handleSignUp} className="mt-4 space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="signup-name">Your name</Label>
                    <Input
                      id="signup-name"
                      placeholder="Aarav Mehta"
                      value={signupName}
                      onChange={(e) => setSignupName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="signup-email">Email</Label>
                    <Input
                      id="signup-email"
                      type="email"
                      placeholder="aarav@example.com"
                      value={signupEmail}
                      onChange={(e) => setSignupEmail(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="signup-password">Password</Label>
                    <Input
                      id="signup-password"
                      type="password"
                      placeholder="Min 6 characters"
                      value={signupPassword}
                      onChange={(e) => setSignupPassword(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="signup-upi">UPI ID (optional)</Label>
                    <Input
                      id="signup-upi"
                      placeholder="aarav@okaxis"
                      value={signupUpi}
                      onChange={(e) => setSignupUpi(e.target.value)}
                    />
                  </div>
                  <Button type="submit" className="w-full" disabled={submitting}>
                    <UserPlus className="h-4 w-4" />
                    {submitting ? "Creating account..." : "Create account"}
                  </Button>
                </form>
              </TabsContent>

              <TabsContent value="signin">
                <form onSubmit={handleSignIn} className="mt-4 space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="signin-email">Email</Label>
                    <Input
                      id="signin-email"
                      type="email"
                      placeholder="aarav@example.com"
                      value={signinEmail}
                      onChange={(e) => setSigninEmail(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="signin-password">Password</Label>
                    <Input
                      id="signin-password"
                      type="password"
                      placeholder="••••••••"
                      value={signinPassword}
                      onChange={(e) => setSigninPassword(e.target.value)}
                      required
                    />
                  </div>
                  <Button type="submit" className="w-full" disabled={submitting}>
                    <KeyRound className="h-4 w-4" />
                    {submitting ? "Signing in..." : "Sign in"}
                  </Button>
                </form>
              </TabsContent>

              <TabsContent value="guest">
                <form onSubmit={handleGuestSignIn} className="mt-4 space-y-4">
                  <p className="text-sm text-muted-foreground">
                    Skip passwords for a quick hackathon or weekend room using Supabase Anonymous
                    Auth.
                  </p>
                  <div className="space-y-2">
                    <Label htmlFor="guest-name">Display name</Label>
                    <Input
                      id="guest-name"
                      placeholder="Riya"
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      required
                    />
                  </div>
                  <Button type="submit" variant="accent" className="w-full" disabled={submitting}>
                    {submitting ? "Starting session..." : "Continue as guest"}
                  </Button>
                </form>
              </TabsContent>
            </Tabs>
          </div>
        )}
      </main>
    </div>
  );
}
