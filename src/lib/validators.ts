import { z } from "zod";

export const registerSchema = z.object({
  email: z.string().trim().email().max(320).transform((value) => value.toLowerCase()),
  name: z.string().trim().min(2).max(120),
  password: z.string().min(8).max(128),
});

export const loginSchema = z.object({
  email: z.string().trim().email().max(320).transform((value) => value.toLowerCase()),
  password: z.string().min(1).max(128),
});

export const organizationCreateSchema = z.object({
  name: z.string().trim().min(2).max(140),
});

export const organizationUpdateSchema = z.object({
  name: z.string().trim().min(2).max(140),
});

export const roleSchema = z.enum(["ADMIN", "MANAGER", "MEMBER"]);

export const memberInviteSchema = z.object({
  email: z.string().trim().email().max(320).transform((value) => value.toLowerCase()),
  role: roleSchema.default("MEMBER"),
});

export const memberRoleUpdateSchema = z.object({
  role: roleSchema,
});

export const projectCreateSchema = z.object({
  description: z.string().trim().max(5000).optional(),
  name: z.string().trim().min(2).max(160),
  status: z.enum(["ACTIVE", "COMPLETED", "ARCHIVED"]).default("ACTIVE"),
  startDate: z.string().datetime().nullable().optional(),
  endDate: z.string().datetime().nullable().optional(),
});

export const projectUpdateSchema = z
  .object({
    description: z.string().trim().max(5000).nullable().optional(),
    name: z.string().trim().min(2).max(160).optional(),
    status: z.enum(["ACTIVE", "COMPLETED", "ARCHIVED"]).optional(),
    startDate: z.string().datetime().nullable().optional(),
    endDate: z.string().datetime().nullable().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one project field must be provided.",
  });

export const taskCreateSchema = z.object({
  assignedToUserId: z.string().nullable().optional(),
  description: z.string().trim().max(5000).optional(),
  dueDate: z.string().datetime().nullable().optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).default("MEDIUM"),
  rating: z.number().int().min(1).max(5).nullable().optional(),
  status: z.enum(["TODO", "IN_PROGRESS", "BLOCKED", "DONE"]).default("TODO"),
  title: z.string().trim().min(2).max(180),
});

export const taskUpdateSchema = z
  .object({
    assignedToUserId: z.string().nullable().optional(),
    description: z.string().trim().max(5000).nullable().optional(),
    dueDate: z.string().datetime().nullable().optional(),
    priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).optional(),
    rating: z.number().int().min(1).max(5).nullable().optional(),
    status: z.enum(["TODO", "IN_PROGRESS", "BLOCKED", "DONE"]).optional(),
    title: z.string().trim().min(2).max(180).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one task field must be provided.",
  });

export const taskCommentCreateSchema = z.object({
  body: z.string().trim().min(1).max(5000),
});
