import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getSupabaseEnv, isSupabaseConfigured } from "./env";
import {
  signInAsGuest,
  signInWithEmail,
  signOutUser,
  signUpWithEmail,
  syncUserProfile,
  updateUserProfile,
} from "./auth";

const mockAuth = {
  signUp: vi.fn(),
  signInWithPassword: vi.fn(),
  signInAnonymously: vi.fn(),
  signOut: vi.fn(),
  updateUser: vi.fn(),
};

const mockProfileRow = {
  id: "u1",
  email: "aman@example.com",
  display_name: "Aman",
  avatar_color: "#4F46E5",
  upi_id: "aman@upi",
  is_anonymous: false,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

vi.mock("./client", () => ({
  createClient: () => ({
    auth: mockAuth,
    from: () => ({
      upsert: () => ({
        select: () => ({
          single: async () => ({ data: mockProfileRow, error: null }),
        }),
      }),
      update: () => ({
        eq: () => ({
          select: () => ({
            single: async () => ({ data: mockProfileRow, error: null }),
          }),
        }),
      }),
    }),
  }),
}));

describe("Supabase env & auth client helpers", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("checks configuration and throws clearly when keys are missing", () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    expect(isSupabaseConfigured()).toBe(false);
    expect(() => getSupabaseEnv()).toThrow(/Missing Supabase env vars/i);

    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://demo.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key";
    expect(isSupabaseConfigured()).toBe(true);
    expect(getSupabaseEnv()).toEqual({
      url: "https://demo.supabase.co",
      anonKey: "anon-key",
    });
  });

  it("syncs profiles, signs up/in, supports guest sessions, updates profile, and signs out", async () => {
    const fakeUser = {
      id: "u1",
      email: "aman@example.com",
      is_anonymous: false,
      user_metadata: {},
    } as never;
    const synced = await syncUserProfile(fakeUser, { displayName: "Aman" });
    expect(synced.display_name).toBe("Aman");

    mockAuth.signUp.mockResolvedValue({ data: { user: fakeUser, session: {} }, error: null });
    const up = await signUpWithEmail({
      email: "aman@example.com",
      password: "password123",
      displayName: "Aman",
      upiId: "aman@upi",
    });
    expect(up.profile?.display_name).toBe("Aman");

    mockAuth.signInWithPassword.mockResolvedValue({ data: { user: fakeUser }, error: null });
    const signedIn = await signInWithEmail({ email: "aman@example.com", password: "password123" });
    expect(signedIn.profile?.id).toBe("u1");

    mockAuth.signInAnonymously.mockResolvedValue({ data: { user: fakeUser }, error: null });
    const guest = await signInAsGuest({ displayName: "Traveler" });
    expect(guest.profile?.display_name).toBe("Aman");

    mockAuth.updateUser.mockResolvedValue({ error: null });
    const updated = await updateUserProfile("u1", {
      displayName: "Aman",
      avatarColor: "#4F46E5",
      upiId: "aman@upi",
    });
    expect(updated.upi_id).toBe("aman@upi");

    mockAuth.signOut.mockResolvedValue({ error: null });
    await signOutUser();
    expect(mockAuth.signOut).toHaveBeenCalledTimes(1);
  });
});
