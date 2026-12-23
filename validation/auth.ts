import { z } from "zod";

// Sign-up asks only for what an account needs. Security checks that matter stay: a real email
// (it gets a confirmation link), a password long enough to be safe, and the two passwords matching.
// Supabase enforces its own minimum (6) on the server; 8 here is the stronger of the two.
export const registerSchema = z
  .object({
    email: z.string().min(1, "Enter your email.").email("That doesn't look like an email address."),
    username: z
      .string()
      .min(3, "Use at least 3 characters.")
      .max(30, "Use 30 characters or fewer.")
      // Letters and numbers only: usernames are looked up with a case-insensitive pattern match on the
      // server, where symbols like _ or % would act as wildcards.
      .regex(/^[a-zA-Z0-9]+$/, "Use only letters and numbers, no spaces."),
    password: z
      .string()
      .min(8, "Use at least 8 characters.")
      .max(72, "Use 72 characters or fewer."),
    confirmPassword: z.string().min(1, "Type your password again."),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "The passwords don't match.",
  });

export type RegisterFormData = z.infer<typeof registerSchema>;
