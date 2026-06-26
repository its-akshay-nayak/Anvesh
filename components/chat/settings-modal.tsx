'use client';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface SettingsModalProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  isFirstTime: boolean;
  onSettingsSaved: () => void;
}

/** Legacy storage keys kept for cleanup only — no longer written to. */
export const OPENAI_API_KEY_STORAGE_KEY = 'openai_api_key';
export const X_AI_API_KEY_STORAGE_KEY = 'x_ai_api_key';

export function SettingsModal({
  isOpen,
  onOpenChange,
  isFirstTime,
  onSettingsSaved,
}: SettingsModalProps) {
  const handleClose = () => {
    onOpenChange(false);
    onSettingsSaved();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>
            {isFirstTime ? 'Welcome to AnveshAI' : 'Settings'}
          </DialogTitle>
          <DialogDescription>
            AnveshAI uses 100% open-source models. API keys are configured
            server-side via environment variables — no keys needed here.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2 text-sm text-muted-foreground">
          <div className="rounded-lg border p-4 space-y-2 bg-muted/30">
            <p className="font-semibold text-foreground">Free providers configured by your admin:</p>
            <ul className="list-disc list-inside space-y-1">
              <li>
                <strong>Groq</strong> — LLaMA 3.3 70B · DeepSeek R1 · Gemma 2
                (14,400 req/day free)
              </li>
              <li>
                <strong>Google Gemini</strong> — 1.5 Flash · 1.5 Pro (free tier)
              </li>
              <li>
                <strong>LiteLLM Proxy</strong> — self-hosted on Railway
                (optional)
              </li>
            </ul>
          </div>
          <p>
            To change models, ask your administrator to update the{' '}
            <code className="bg-muted px-1 py-0.5 rounded">GROQ_API_KEY</code>{' '}
            or{' '}
            <code className="bg-muted px-1 py-0.5 rounded">
              GOOGLE_GENERATIVE_AI_API_KEY
            </code>{' '}
            environment variables.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
