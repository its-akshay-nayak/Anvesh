import { z } from 'zod';
import { extractMessageText } from './defaults';

const messageSchema = z.object({
  role: z.string(),
  content: z.unknown().optional(),
  parts: z.unknown().optional(),
});

export const publicChatRequestSchema = z.object({
  slug: z.string().min(1),
  sessionToken: z.string().min(1),
  message: z.string().min(1).max(4000).optional(),
  messages: z.array(messageSchema).optional(),
  studySystemSuffix: z.string().max(1000).optional(),
  id: z.string().optional(),
  data: z.unknown().optional(),
});

export type PublicChatRequest = z.infer<typeof publicChatRequestSchema>;

export function parsePublicChatRequest(body: unknown): {
  ok: true;
  data: PublicChatRequest & { message: string };
} | {
  ok: false;
  errors: ReturnType<z.ZodError['flatten']>;
} {
  const parsed = publicChatRequestSchema.safeParse(body);
  if (!parsed.success) {
    return { ok: false, errors: parsed.error.flatten() };
  }

  let message = parsed.data.message?.trim() ?? '';
  if (!message && parsed.data.messages?.length) {
    const lastUser = [...parsed.data.messages]
      .reverse()
      .find((m) => m.role === 'user');
    message = extractMessageText(lastUser);
  }

  if (!message) {
    return {
      ok: false,
      errors: {
        formErrors: ['Could not read the user message from the request.'],
        fieldErrors: { message: ['Message is required'] },
      },
    };
  }

  if (message.length > 4000) {
    return {
      ok: false,
      errors: {
        formErrors: [],
        fieldErrors: { message: ['Message must be 4000 characters or less'] },
      },
    };
  }

  return { ok: true, data: { ...parsed.data, message } };
}
