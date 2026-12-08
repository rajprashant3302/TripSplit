import { describe, expect, it } from "vitest";

import { guestSchema, profileSchema, signInSchema, signUpSchema } from "./auth";

describe("Supabase auth validation schemas", () => {
  it("validates sign-up payloads", () => {
    const valid = signUpSchema.safeParse({
      email: "aman@example.com",
      password: "password123",
      displayName: "Aman",
      upiId: "aman@okicici",
    });
    expect(valid.success).toBe(true);

    const invalid = signUpSchema.safeParse({
      email: "bad-email",
      password: "123",
      displayName: "A",
    });
    expect(invalid.success).toBe(false);
  });

  it("validates sign-in, guest, and profile schemas", () => {
    expect(signInSchema.safeParse({ email: "riya@example.com", password: "secret" }).success).toBe(
      true
    );
    expect(guestSchema.safeParse({ displayName: "R" }).success).toBe(false);
    expect(
      profileSchema.safeParse({
        displayName: "Riya",
        avatarColor: "#4F46E5",
        upiId: "riya@okaxis",
      }).success
    ).toBe(true);
    expect(
      profileSchema.safeParse({
        displayName: "Riya",
        avatarColor: "not-hex",
      }).success
    ).toBe(false);
  });
});
