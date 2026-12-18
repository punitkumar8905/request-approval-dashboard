import { z } from 'zod';

export const createRequestSchema = z.strictObject({
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().min(1).max(2000),
});

export const actionSchema = z.strictObject({
  action: z.enum(['submit', 'approve', 'reject', 'cancel']),
});

export const loginSchema = z.strictObject({
  email: z.email(),
  password: z.string().min(1).max(256),
});

export const extractionInputSchema = z.strictObject({
  notes: z.string().trim().min(1).max(3000),
});
