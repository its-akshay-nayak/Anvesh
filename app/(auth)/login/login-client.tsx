'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useActionState, useEffect, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { useSession } from 'next-auth/react';
import { GraduationCap, ArrowRight, Loader2, Sparkles } from 'lucide-react';

import { login, type LoginActionState } from '../actions';
import { toast } from '@/components/toast';
import { AuthDivider, GoogleSignInButton } from '@/components/auth/google-sign-in-button';

function SubmitBtn({ isSuccessful }: { isSuccessful: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type={pending ? 'button' : 'submit'}
      disabled={pending || isSuccessful}
      className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl gradient-teal text-background font-bold text-sm hover:opacity-90 transition-opacity disabled:opacity-60 disabled:cursor-not-allowed"
    >
      {pending || isSuccessful ? (
        <><Loader2 className="w-4 h-4 animate-spin" /> Signing in…</>
      ) : (
        <>Sign in to dashboard <ArrowRight className="w-4 h-4" /></>
      )}
    </button>
  );
}

export function LoginPageClient({
  googleAuthEnabled,
  callbackUrl = '/dashboard',
}: {
  googleAuthEnabled: boolean;
  callbackUrl?: string;
}) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [isSuccessful, setIsSuccessful] = useState(false);
  const { update: updateSession } = useSession();

  const [state, formAction] = useActionState<LoginActionState, FormData>(login, { status: 'idle' });

  useEffect(() => {
    if (state.status === 'failed') {
      toast({ type: 'error', description: 'Incorrect email or password.' });
    } else if (state.status === 'invalid_data') {
      toast({ type: 'error', description: 'Please check your email and password.' });
    } else if (state.status === 'success') {
      setIsSuccessful(true);
      updateSession();
      router.push(callbackUrl);
      router.refresh();
    }
  }, [state.status, router, updateSession, callbackUrl]);

  const handleSubmit = (formData: FormData) => {
    setEmail(formData.get('email') as string);
    formAction(formData);
  };

  return (
    <div className="min-h-dvh bg-background flex">
      <div className="hidden lg:flex flex-col justify-between w-[44%] bg-card border-r border-border/60 p-12 relative overflow-hidden">
        <div className="absolute inset-0 bg-grid opacity-30 pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-primary/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative">
          <Link href="/" className="flex items-center gap-2.5 font-bold text-lg">
            <div className="w-9 h-9 rounded-xl gradient-teal flex items-center justify-center">
              <GraduationCap className="w-5 h-5 text-background" />
            </div>
            AnveshAI
          </Link>
        </div>

        <div className="relative space-y-8">
          <div>
            <h2 className="text-3xl font-extrabold leading-snug mb-3">
              Welcome back,
              <br />
              <span className="text-primary">Professor</span>
            </h2>
            <p className="text-muted-foreground text-sm leading-relaxed">
              Sign in to manage your course chatbots, review student conversations, and keep your knowledge base up to date.
            </p>
          </div>

          <div className="bg-primary/5 border border-primary/20 rounded-xl p-5">
            <Sparkles className="w-4 h-4 text-primary mb-3" />
            <p className="text-sm text-foreground/80 leading-relaxed italic">
              "Students ask questions they'd never raise in class. AnveshAI gives them a safe, always-available space to learn."
            </p>
            <p className="text-xs text-muted-foreground mt-3 font-medium">— Early adopter educator</p>
          </div>
        </div>

        <div className="relative">
          <p className="text-xs text-muted-foreground">
            Open-source · Apache 2.0 · Free forever
          </p>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          <Link href="/" className="flex items-center gap-2 font-bold mb-8 lg:hidden">
            <div className="w-8 h-8 rounded-xl gradient-teal flex items-center justify-center">
              <GraduationCap className="w-4 h-4 text-background" />
            </div>
            AnveshAI
          </Link>

          <div className="mb-8">
            <h1 className="text-2xl font-extrabold mb-1.5">Sign in</h1>
            <p className="text-sm text-muted-foreground">
              Don't have an account?{' '}
              <Link href="/register" className="text-primary font-semibold hover:underline">
                Create one free
              </Link>
            </p>
          </div>

          {googleAuthEnabled && (
            <>
              <GoogleSignInButton callbackUrl={callbackUrl} />
              <div className="my-4">
                <AuthDivider />
              </div>
            </>
          )}

          <form action={handleSubmit} className="space-y-5">
            <div className="space-y-1.5">
              <label htmlFor="email" className="block text-sm font-medium">
                Email address
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                autoFocus
                defaultValue={email}
                placeholder="you@university.edu"
                className="w-full px-4 py-3 rounded-xl bg-secondary border border-border text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="password" className="block text-sm font-medium">
                  Password
                </label>
                <span className="text-xs text-muted-foreground hover:text-primary transition-colors cursor-pointer">
                  Forgot password?
                </span>
              </div>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                placeholder="Your password"
                className="w-full px-4 py-3 rounded-xl bg-secondary border border-border text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all"
              />
            </div>

            <SubmitBtn isSuccessful={isSuccessful} />
          </form>

          <p className="mt-8 text-xs text-center text-muted-foreground">
            By signing in you agree to our{' '}
            <span className="text-primary cursor-pointer hover:underline">Terms of Service</span>
            {' and '}
            <span className="text-primary cursor-pointer hover:underline">Privacy Policy</span>.
          </p>
        </div>
      </div>
    </div>
  );
}
