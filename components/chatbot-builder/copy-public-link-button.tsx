'use client';

import { useState } from 'react';
import { Copy, Check } from 'lucide-react';
import { cn } from '@/lib/utils';

interface CopyPublicLinkButtonProps {
  slug: string;
  className?: string;
  title?: string;
}

export function CopyPublicLinkButton({
  slug,
  className,
  title = 'Copy public link',
}: CopyPublicLinkButtonProps) {
  const [copied, setCopied] = useState(false);

  async function copyLink() {
    const url = `${window.location.origin}/c/${slug}`;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <button
      type="button"
      onClick={copyLink}
      className={cn(
        'inline-flex items-center justify-center rounded-lg border hover:bg-muted transition-colors',
        className,
      )}
      title={copied ? 'Copied!' : title}
      aria-label={copied ? 'Link copied' : title}
    >
      {copied ? (
        <Check className="w-3.5 h-3.5 text-green-500" />
      ) : (
        <Copy className="w-3.5 h-3.5" />
      )}
    </button>
  );
}
