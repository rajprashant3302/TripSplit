"use client";

import * as React from "react";
import Link from "next/link";
import { LogIn, LogOut, UserCheck } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/lib/supabase/client";
import { signOutUser, type UserProfile } from "@/lib/supabase/auth";
import { isSupabaseConfigured } from "@/lib/supabase/env";

/** Header authentication pill showing current `users` profile or Sign in link. */
export function AuthStatusButton() {
  const [loading, setLoading] = React.useState(true);
  const [profile, setProfile] = React.useState<UserProfile | null>(null);
  const [userEmail, setUserEmail] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }

    const supabase = createClient();
    let mounted = true;

    const loadSession = async () => {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!mounted) return;
        if (!user) {
          setProfile(null);
          setUserEmail(null);
          setLoading(false);
          return;
        }
        setUserEmail(user.email ?? (user.is_anonymous ? "Guest session" : null));
        const { data: userRow } = await supabase
          .from("users")
          .select("*")
          .eq("id", user.id)
          .maybeSingle();
        if (mounted) {
          setProfile(userRow);
        }
      } catch {
        // Non-blocking in header
      } finally {
        if (mounted) setLoading(false);
      }
    };

    void loadSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      void loadSession();
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  if (loading) {
    return <Skeleton className="h-11 w-24 rounded-pill" />;
  }

  if (!profile && !userEmail) {
    return (
      <Button variant="outline" asChild className="rounded-pill">
        <Link href="/auth">
          <LogIn className="h-4 w-4" />
          Sign in
        </Link>
      </Button>
    );
  }

  const label = profile?.display_name || userEmail || "Traveler";
  const initials = label.slice(0, 2).toUpperCase();

  const handleSignOut = async () => {
    try {
      await signOutUser();
      setProfile(null);
      setUserEmail(null);
      toast.success("Signed out");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not sign out");
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="gap-2 rounded-pill pl-2 pr-3">
          <span
            className="inline-flex h-7 w-7 items-center justify-center rounded-pill text-xs font-bold text-white"
            style={{ backgroundColor: profile?.avatar_color ?? "#4F46E5" }}
          >
            {initials}
          </span>
          <span className="max-w-[110px] truncate text-xs font-semibold">{label}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>
          <p className="font-semibold text-ink">{label}</p>
          <p className="text-[11px] font-normal text-muted-foreground">
            {userEmail ?? "Authenticated"}
          </p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/auth">
            <UserCheck className="h-4 w-4" />
            Account &amp; UPI profile
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={handleSignOut} className="text-negative focus:text-negative">
          <LogOut className="h-4 w-4" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
