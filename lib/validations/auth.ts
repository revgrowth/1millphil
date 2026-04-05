import { z } from "zod"

export const registerSchema = z
  .object({
    fullName: z
      .string()
      .min(2, "Name must be at least 2 characters")
      .max(100, "Name must be under 100 characters"),
    email: z.string().email("Please enter a valid email address"),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .regex(/[0-9]/, "Password must contain at least one number")
      .regex(
        /[^a-zA-Z0-9]/,
        "Password must contain at least one special character"
      ),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  })

export type RegisterInput = z.infer<typeof registerSchema>

export const loginSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
  password: z.string().min(1, "Password is required"),
})

export type LoginInput = z.infer<typeof loginSchema>

export const resetPasswordSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
})

export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>

export const updatePasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .regex(/[0-9]/, "Password must contain at least one number")
      .regex(
        /[^a-zA-Z0-9]/,
        "Password must contain at least one special character"
      ),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  })

export type UpdatePasswordInput = z.infer<typeof updatePasswordSchema>

const US_STATES = [
  "AL","AK","AZ","AR","CA","CO","CT","DE","DC","FL","GA","HI","ID","IL","IN",
  "IA","KS","KY","LA","ME","MD","MA","MI","MN","MS","MO","MT","NE","NV","NH",
  "NJ","NM","NY","NC","ND","OH","OK","OR","PA","RI","SC","SD","TN","TX","UT",
  "VT","VA","WA","WV","WI","WY",
] as const

export const completeProfileSchema = z.object({
  phone: z
    .string()
    .min(10, "Please enter a valid phone number")
    .max(20, "Phone number is too long"),
  address_line_1: z.string().min(1, "Address is required"),
  address_line_2: z.string().optional().default(""),
  city: z.string().min(1, "City is required"),
  state: z.string().refine((val) => US_STATES.includes(val as typeof US_STATES[number]), {
    message: "Please select a state",
  }),
  zip: z.string().regex(/^\d{5}$/, "ZIP must be a 5-digit US code"),
})

export type CompleteProfileInput = z.infer<typeof completeProfileSchema>

export const profileUpdateSchema = z.object({
  full_name: z
    .string()
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name must be under 100 characters"),
  phone: z
    .string()
    .min(10, "Please enter a valid phone number")
    .max(20, "Phone number is too long"),
  address_line_1: z.string().min(1, "Address is required"),
  address_line_2: z.string().optional().default(""),
  city: z.string().min(1, "City is required"),
  state: z.string().refine(
    (val) => US_STATES.includes(val as (typeof US_STATES)[number]),
    { message: "Please select a state" }
  ),
  zip: z.string().regex(/^\d{5}$/, "ZIP must be a 5-digit US code"),
})

export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>

export { US_STATES }
