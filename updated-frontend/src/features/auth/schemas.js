import { z } from "zod";

// Mirrors the backend's own validation (controllers/authController.js) so
// errors show up before the request is sent.
const MOBILE_PATTERN = /^[6-9]\d{9}$/;

const digitsOnly = (value) => value.replace(/\D/g, "");

export const loginSchema = z.object({
  mobile: z.string().trim().min(1, "Mobile is required"),
  password: z.string().min(1, "Password is required"),
});

// Sign-up asks for the number only (no name or email); the number is verified with a code.
export const phoneSignupSchema = z
  .object({
    mobile: z.string().trim().min(1, "Mobile is required").regex(MOBILE_PATTERN, "Enter a valid 10-digit mobile number"),
    password: z.string().min(1, "Password is required").min(8, "Password must be at least 8 characters long."),
    confirm_password: z.string().min(1, "Confirm password is required"),
    referral_code: z.string().trim().optional(),
    tandc: z.boolean().refine((v) => v, "You must accept the Terms & Conditions."),
  })
  .refine((values) => values.confirm_password === values.password, { path: ["confirm_password"], message: "Confirm password does not match." });

export const codeSchema = z.object({ code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code") });

export const registerSchema = z
  .object({
    name: z.string().trim().min(1, "Name is required"),
    dialCode: z.string().min(1, "Dial code is required"),
    mobile: z
      .string()
      .trim()
      .min(1, "Mobile is required")
      .regex(MOBILE_PATTERN, "Enter valid mobile"),
    password: z
      .string()
      .min(1, "Password is required")
      .min(8, "Password must be at least 8 characters long."),
    confirm_password: z.string().min(1, "Confirm password is required"),
    referral_code: z.string().trim().optional(),
    tandc: z.boolean(),
  })
  .refine((values) => values.confirm_password === values.password, {
    path: ["confirm_password"],
    message: "Confirm password does not match.",
  })
  .refine((values) => values.tandc, {
    path: ["tandc"],
    message: "You must accept the Terms & Conditions.",
  });

export const otpSchema = z.object({
  otp: z.string().length(6, "Otp Is Required"),
});

export const resetPasswordSchema = z.object({
  password: z.string().min(1, "Password is required").min(8, "Password must be at least 8 characters long"),
});

export const mobileSchema = z.object({
  mobile: z.string().trim().min(1, "Mobile is required").regex(MOBILE_PATTERN, "Enter a valid 10-digit mobile number"),
});

export const sanitizeMobile = (value) => digitsOnly(value).slice(0, 10);
