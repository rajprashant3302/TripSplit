"use client";

import type { User } from "@supabase/supabase-js";
import { z } from "zod";

import { createClient } from "./client";
import type { Tables } from "./database.types";

export type UserProfile = Tables<"users">;

export const signUpSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  displayName: z.string().trim().min(2, "Display name must be at least 2 characters").max(40),
  upiId: z.string().trim().max(80).optional(),
});

export const signInSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password"),
});

export const guestSchema = z.object({
  displayName: z.string().trim().min(2, "Enter a name (at least 2 characters)").max(40),
});

export const profileSchema = z.object({
  displayName: z.string().trim().min(2, "Name must be at least 2 characters").max(40),
  avatarColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Pick a valid hex color"),
  upiId: z.string().trim().max(80).optional(),
});

/**
 * Ensures a matching row exists in `public.users` for the authenticated Supabase user
 * and returns the latest profile row.
 */
export async function syncUserProfile(
  user: User,
  overrides?: { displayName?: string; avatarColor?: string; upiId?: string | null }
): Promise<UserProfile> {
  const supabase = createClient();
  const fallbackName =
    overrides?.displayName?.trim() ||
    (typeof user.user_metadata?.display_name === "string"
      ? user.user_metadata.display_name.trim()
      : "") ||
    (user.email ? user.email.split("@")[0] : "") ||
    "Traveler";

  const normalizedEmail = user.email?.trim() ? user.email.trim() : null;

  const payload = {
    id: user.id,
    email: normalizedEmail,
    display_name: fallbackName,
    avatar_color: overrides?.avatarColor ?? "#4F46E5",
    upi_id: overrides?.upiId !== undefined ? overrides.upiId || null : undefined,
    is_anonymous: Boolean(user.is_anonymous),
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from("users")
    .upsert(payload, { onConflict: "id" })
    .select("*")
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

export async function signUpWithEmail(input: z.infer<typeof signUpSchema>) {
  const parsed = signUpSchema.parse(input);
  const supabase = createClient();

  const { data, error } = await supabase.auth.signUp({
    email: parsed.email,
    password: parsed.password,
    options: {
      data: {
        display_name: parsed.displayName,
      },
    },
  });

  if (error) {
    throw new Error(error.message);
  }

  let profile: UserProfile | null = null;
  if (data.user && data.session) {
    profile = await syncUserProfile(data.user, {
      displayName: parsed.displayName,
      upiId: parsed.upiId || null,
    });
  }

  return {
    user: data.user,
    session: data.session,
    profile,
    needsEmailVerification: Boolean(data.user && !data.session),
  };
}

export async function signInWithEmail(input: z.infer<typeof signInSchema>) {
  const parsed = signInSchema.parse(input);
  const supabase = createClient();

  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.email,
    password: parsed.password,
  });

  if (error) {
    throw new Error(error.message);
  }

  const profile = data.user ? await syncUserProfile(data.user) : null;
  return { user: data.user, session: data.session, profile };
}

export async function signInAsGuest(input: z.infer<typeof guestSchema>) {
  const parsed = guestSchema.parse(input);
  const supabase = createClient();

  const { data, error } = await supabase.auth.signInAnonymously({
    options: {
      data: {
        display_name: parsed.displayName,
      },
    },
  });

  if (error) {
    throw new Error(error.message);
  }

  const profile = data.user
    ? await syncUserProfile(data.user, { displayName: parsed.displayName })
    : null;

  return { user: data.user, session: data.session, profile };
}

export async function updateUserProfile(
  userId: string,
  input: z.infer<typeof profileSchema>
): Promise<UserProfile> {
  const parsed = profileSchema.parse(input);
  const supabase = createClient();

  const { data, error } = await supabase
    .from("users")
    .update({
      display_name: parsed.displayName,
      avatar_color: parsed.avatarColor,
      upi_id: parsed.upiId || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", userId)
    .select("*")
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

export async function signOutUser(): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.auth.signOut();
  if (error) {
    throw new Error(error.message);
  }
}
