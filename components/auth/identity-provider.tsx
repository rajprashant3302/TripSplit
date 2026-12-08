"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { Sparkles } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { signInAsGuest, syncUserProfile } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";

const STORAGE_NAME_KEY = "tripsplit:display_name";
const STORAGE_PROMPTED_KEY = "tripsplit:name_prompted";
const STORAGE_COLOR_KEY = "tripsplit:avatar_color";

const AVATAR_COLORS = ["#4F46E5", "#FF6B4A", "#10B981", "#F59E0B", "#0EA5E9", "#EC4899"];

export interface IdentityContextValue {
  userId: string | null;
  displayName: string;
  avatarColor: string;
  isAnonymous: boolean;
  ready: boolean;
  saveIdentity: (name: string, color?: string) => Promise<void>;
  openNamePrompt: () => void;
}

const IdentityContext = React.createContext<IdentityContextValue>({
  userId: null,
  displayName: "",
  avatarColor: "#4F46E5",
  isAnonymous: true,
  ready: false,
  saveIdentity: async () => {},
  openNamePrompt: () => {},
});

export function useIdentity() {
  return React.useContext(IdentityContext);
}

/**
 * Ensures an anonymous (or existing) Supabase auth session on first visit
 * and shows a lightweight "What should we call you?" prompt when no display name is set.
 */
export function IdentityProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [userId, setUserId] = React.useState<string | null>(null);
  const [displayName, setDisplayName] = React.useState("");
  const [avatarColor, setAvatarColor] = React.useState("#4F46E5");
  const [isAnonymous, setIsAnonymous] = React.useState(true);
  const [ready, setReady] = React.useState(false);

  const [promptOpen, setPromptOpen] = React.useState(false);
  const [draftName, setDraftName] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    const savedColor = window.localStorage.getItem(STORAGE_COLOR_KEY);
    if (savedColor) setAvatarColor(savedColor);

    const savedName = window.localStorage.getItem(STORAGE_NAME_KEY) ?? "";
    if (savedName) {
      setDisplayName(savedName);
      setDraftName(savedName);
    }

    if (!isSupabaseConfigured()) {
      setReady(true);
      return;
    }

    const supabase = createClient();
    let mounted = true;

    const initAuth = async () => {
      try {
        const {
          data: { user: existingUser },
        } = await supabase.auth.getUser();

        let activeUser = existingUser;
        if (!activeUser) {
          const anon = await supabase.auth.signInAnonymously({
            options: {
              data: {
                display_name: savedName || "Traveler",
              },
            },
          });
          activeUser = anon.data.user;
        }

        if (!mounted) return;

        if (activeUser) {
          setUserId(activeUser.id);
          setIsAnonymous(Boolean(activeUser.is_anonymous));

          const { data: userRow } = await supabase
            .from("users")
            .select("*")
            .eq("id", activeUser.id)
            .maybeSingle();

          const resolvedName =
            savedName ||
            (userRow?.display_name && userRow.display_name !== "Traveler"
              ? userRow.display_name
              : "");

          if (resolvedName && mounted) {
            setDisplayName(resolvedName);
            setDraftName(resolvedName);
            window.localStorage.setItem(STORAGE_NAME_KEY, resolvedName);
          }

          if (userRow?.avatar_color && mounted) {
            setAvatarColor(userRow.avatar_color);
            window.localStorage.setItem(STORAGE_COLOR_KEY, userRow.avatar_color);
          }

          const wasPrompted = window.localStorage.getItem(STORAGE_PROMPTED_KEY) === "1";
          const skipPromptRoute =
            pathname?.startsWith("/auth") ||
            pathname?.startsWith("/design") ||
            pathname?.startsWith("/join");
          if (!resolvedName && !wasPrompted && !skipPromptRoute && mounted) {
            setPromptOpen(true);
          }
        }
      } catch {
        // Keep app usable even if anonymous sign-in is unavailable offline
      } finally {
        if (mounted) setReady(true);
      }
    };

    void initAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      if (session?.user) {
        setUserId(session.user.id);
        setIsAnonymous(Boolean(session.user.is_anonymous));
      } else {
        setUserId(null);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [pathname]);

  const saveIdentity = React.useCallback(
    async (name: string, color?: string) => {
      const trimmed = name.trim();
      if (trimmed.length < 2) {
        throw new Error("Please enter at least 2 characters for your name.");
      }
      const chosenColor = color ?? avatarColor;
      window.localStorage.setItem(STORAGE_NAME_KEY, trimmed);
      window.localStorage.setItem(STORAGE_COLOR_KEY, chosenColor);
      window.localStorage.setItem(STORAGE_PROMPTED_KEY, "1");
      setDisplayName(trimmed);
      setDraftName(trimmed);
      setAvatarColor(chosenColor);

      if (isSupabaseConfigured()) {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) {
          const res = await signInAsGuest({ displayName: trimmed });
          if (res.user) setUserId(res.user.id);
        } else {
          await syncUserProfile(user, { displayName: trimmed, avatarColor: chosenColor });
        }
      }
    },
    [avatarColor]
  );

  const handlePromptSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveIdentity(draftName);
      setPromptOpen(false);
      toast.success(`Nice to meet you, ${draftName.trim()}!`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save name");
    } finally {
      setSaving(false);
    }
  };

  const handleDismiss = () => {
    window.localStorage.setItem(STORAGE_PROMPTED_KEY, "1");
    setPromptOpen(false);
  };

  const value = React.useMemo<IdentityContextValue>(
    () => ({
      userId,
      displayName,
      avatarColor,
      isAnonymous,
      ready,
      saveIdentity,
      openNamePrompt: () => setPromptOpen(true),
    }),
    [userId, displayName, avatarColor, isAnonymous, ready, saveIdentity]
  );

  return (
    <IdentityContext.Provider value={value}>
      {children}

      <Dialog
        open={promptOpen}
        onOpenChange={(open) => (!open ? handleDismiss() : setPromptOpen(true))}
      >
        <DialogContent>
          <DialogHeader>
            <div className="mb-1 inline-flex h-10 w-10 items-center justify-center rounded-card bg-primary/10 text-primary">
              <Sparkles className="h-5 w-5" />
            </div>
            <DialogTitle>What should we call you?</DialogTitle>
            <DialogDescription>
              Your group will see this name on trip stops and expense splits. No password needed.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handlePromptSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="identity-name">Your name</Label>
              <Input
                id="identity-name"
                placeholder="e.g. Aman"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                autoFocus
                required
              />
            </div>

            <div className="space-y-2">
              <Label>Pick a badge color</Label>
              <div className="flex flex-wrap gap-2">
                {AVATAR_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setAvatarColor(hex)}
                    aria-label={`Color ${hex}`}
                    className={`h-11 w-11 rounded-pill border-2 transition-transform ${
                      avatarColor === hex
                        ? "scale-105 border-ink ring-2 ring-primary"
                        : "border-transparent"
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="ghost" onClick={handleDismiss}>
                Skip for now
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : "Save name"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </IdentityContext.Provider>
  );
}
