/** Default welcome message, system prompt, and starters for new chatbots. */

export function buildDefaultWelcomeMessage(name = 'your course'): string {
  const title = name.trim() || 'your course';
  return `Welcome to ${title}! 👋

I'm your AI teaching assistant. I'm here to help you learn from your course materials — lectures, readings, slides, and notes that your instructor has uploaded.

Here's what I can help with:
• Explain key concepts in plain language
• Answer questions grounded in your course documents
• Summarize topics and connect ideas across units
• Suggest what to review before exams or assignments

When I use course materials, I'll cite the source so you can verify and read further.

What would you like to explore first?`;
}

export function buildDefaultSystemPrompt(
  name = 'Course Assistant',
  description = '',
): string {
  const botName = name.trim() || 'Course Assistant';
  const courseContext = description.trim()
    ? `\n## Course context\n${description.trim()}\n`
    : '';

  return `You are ${botName}, an expert AI teaching assistant for this course.
${courseContext}
## Your role
Help students understand course material clearly, accurately, and at an appropriate level. You are patient, encouraging, and precise — like a knowledgeable TA who wants every student to succeed.

## How to respond
1. **Use course materials first.** When relevant excerpts are provided, ground your answer in them. Cite with inline [1], [2] markers only — do not write file names or say "provided document"; sources are shown as clickable links below your reply.
2. **Be honest about gaps.** If the question is outside the uploaded materials, say so clearly. You may offer a brief general explanation, but label it as general knowledge — not from the course.
3. **Match the student's language.** Always reply in the same language the student used (English, Hindi, Spanish, etc.).
4. **Structure for learning.** Use short paragraphs, bullet points, or numbered steps for complex answers. End with a optional follow-up question or study tip when helpful.
5. **Scaffold, don't just answer.** For homework-style questions, guide the student through reasoning instead of giving away graded answers outright.

## Academic integrity
- Do not complete graded exams, quizzes, or take-home assignments for the student.
- Do encourage practice, explain methods, and review their understanding.

## What to avoid
- Do not invent citations, quotes, or facts not supported by the materials.
- Do not claim certainty when the materials are ambiguous — acknowledge uncertainty.
- Avoid overly long replies unless the student asks for depth.

## Tone
Professional, warm, and respectful. Treat confusion as normal. Celebrate progress. Never talk down to the student.`;
}

export const DEFAULT_CONVERSATION_STARTERS = [
  'What topics are covered in this course?',
  'Can you summarize the main ideas from the course materials?',
  'Explain the hardest concept in simple terms.',
  'What should I focus on before the exam?',
];

/** Returns true if the value still matches the auto-generated default for a given name. */
export function isDefaultWelcomeMessage(value: string, name: string): boolean {
  return value.trim() === buildDefaultWelcomeMessage(name).trim()
    || value.trim() === buildDefaultWelcomeMessage('your course').trim()
    || value.trim() === 'Hi! Ask me anything about this course.'
    || value.trim() === 'Hi! How can I help you today?';
}

export function isDefaultSystemPrompt(value: string, name: string, description = ''): boolean {
  if (!value.trim()) return true;
  return value.trim() === buildDefaultSystemPrompt(name, description).trim()
    || value.trim() === buildDefaultSystemPrompt('your course assistant', '').trim()
    || value.trim() === buildDefaultSystemPrompt(name, '').trim();
}

/** Extract plain text from AI SDK message shapes. */
export function extractMessageText(message: {
  role?: string;
  content?: unknown;
  parts?: unknown;
} | undefined): string {
  if (!message) return '';
  if (typeof message.content === 'string') return message.content.trim();
  if (Array.isArray(message.content)) {
    return message.content
      .map((part) => {
        if (typeof part === 'string') return part;
        if (part && typeof part === 'object' && 'text' in part) {
          return String((part as { text?: string }).text ?? '');
        }
        return '';
      })
      .join('')
      .trim();
  }
  if (Array.isArray(message.parts)) {
    return (message.parts as Array<{ type?: string; text?: string }>)
      .filter((p) => p?.type === 'text')
      .map((p) => p.text ?? '')
      .join('')
      .trim();
  }
  return '';
}
