'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useActionState, useEffect, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { useSession } from 'next-auth/react';
import { GraduationCap, CheckCircle2, ArrowRight, Loader2, BookOpen, Users, ShieldCheck, ChevronDown } from 'lucide-react';

import { register, type RegisterActionState } from '../actions';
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
      {pending || isSuccessful
        ? <><Loader2 className="w-4 h-4 animate-spin" /> Creating account…</>
        : <>Create free account <ArrowRight className="w-4 h-4" /></>}
    </button>
  );
}

const inputCls = "w-full px-4 py-3 rounded-xl bg-secondary border border-border text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all";
const labelCls = "block text-sm font-medium mb-1.5";

const ROLES = [
  { value: 'professor', label: 'Professor' },
  { value: 'teacher', label: 'Teacher / Instructor' },
  { value: 'researcher', label: 'Researcher' },
  { value: 'student', label: 'Student' },
  { value: 'other', label: 'Other' },
];

const PERKS = [
  { icon: <BookOpen className="w-4 h-4" />, text: 'Upload any course material — PDFs, slides, URLs' },
  { icon: <Users className="w-4 h-4" />, text: 'Students chat instantly with no login required' },
  { icon: <ShieldCheck className="w-4 h-4" />, text: 'Files & chats never used to train AI models' },
];

export function RegisterPageClient({ googleAuthEnabled }: { googleAuthEnabled: boolean }) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [isSuccessful, setIsSuccessful] = useState(false);
  const { update: updateSession } = useSession();

  const [state, formAction] = useActionState<RegisterActionState, FormData>(register, { status: 'idle' });

  useEffect(() => {
    if (state.status === 'user_exists') {
      toast({ type: 'error', description: 'An account with this email already exists.' });
    } else if (state.status === 'domain_not_allowed') {
      toast({ type: 'error', description: 'Registrations are restricted to approved email domains. Please use your institutional email.' });
    } else if (state.status === 'failed') {
      toast({ type: 'error', description: 'Failed to create account. Please try again.' });
    } else if (state.status === 'invalid_data') {
      toast({ type: 'error', description: 'Please fill in all required fields correctly.' });
    } else if (state.status === 'success') {
      toast({ type: 'success', description: 'Account created! Welcome to AnveshAI.' });
      setIsSuccessful(true);
      updateSession();
      router.push('/dashboard');
      router.refresh();
    }
  }, [state, router, updateSession]);

  const handleSubmit = (formData: FormData) => {
    setEmail(formData.get('email') as string);
    formAction(formData);
  };

  return (
    <div className="min-h-dvh bg-background flex">

      {/* ── Left panel ── */}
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
              Transform how your
              <br /><span className="text-primary">students learn</span>
            </h2>
            <p className="text-muted-foreground text-sm leading-relaxed">
              Build AI assistants from your course materials in minutes. Share a single link. Students get instant, accurate answers — no account needed.
            </p>
          </div>
          <ul className="space-y-4">
            {PERKS.map(({ icon, text }) => (
              <li key={text} className="flex items-start gap-3 text-sm">
                <span className="w-7 h-7 rounded-lg bg-primary/15 text-primary flex items-center justify-center flex-shrink-0 mt-0.5">{icon}</span>
                <span className="text-muted-foreground leading-relaxed">{text}</span>
              </li>
            ))}
          </ul>
          <div className="flex items-center gap-3">
            <div className="flex -space-x-2">
              {['P', 'R', 'T', 'E'].map((l) => (
                <div key={l} className="w-7 h-7 rounded-full gradient-teal border-2 border-card flex items-center justify-center text-background text-[10px] font-bold">{l}</div>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">Join educators building smarter classrooms</p>
          </div>
        </div>

        <p className="relative text-xs text-muted-foreground">Open-source · Apache 2.0 · No credit card required</p>
      </div>

      {/* ── Right panel ── */}
      <div className="flex-1 flex items-center justify-center px-6 py-10 overflow-y-auto">
        <div className="w-full max-w-md">

          {/* Mobile brand */}
          <Link href="/" className="flex items-center gap-2 font-bold mb-6 lg:hidden">
            <div className="w-8 h-8 rounded-xl gradient-teal flex items-center justify-center">
              <GraduationCap className="w-4 h-4 text-background" />
            </div>
            AnveshAI
          </Link>

          <div className="mb-7">
            <h1 className="text-2xl font-extrabold mb-1">Create your account</h1>
            <p className="text-sm text-muted-foreground">
              Already have an account?{' '}
              <Link href="/login" className="text-primary font-semibold hover:underline">Sign in</Link>
            </p>
          </div>

          {googleAuthEnabled && (
            <>
              <GoogleSignInButton />
              <div className="my-4">
                <AuthDivider label="or register with email" />
              </div>
            </>
          )}

          <form action={handleSubmit} className="space-y-4">

            {/* Full name */}
            <div>
              <label htmlFor="name" className={labelCls}>
                Full name <span className="text-primary">*</span>
              </label>
              <input
                id="name"
                name="name"
                type="text"
                autoComplete="name"
                required
                autoFocus
                placeholder="Dr. Jane Smith"
                className={inputCls}
              />
            </div>

            {/* Email */}
            <div>
              <label htmlFor="email" className={labelCls}>
                Email address <span className="text-primary">*</span>
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                defaultValue={email}
                placeholder="jane@university.edu"
                className={inputCls}
              />
            </div>

            {/* Role + Institution side by side */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="role" className={labelCls}>
                  Role <span className="text-primary">*</span>
                </label>
                <div className="relative">
                  <select
                    id="role"
                    name="role"
                    defaultValue="professor"
                    className={`${inputCls} appearance-none pr-9 cursor-pointer`}
                  >
                    {ROLES.map(({ value, label }) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                </div>
              </div>
              <div>
                <label htmlFor="institution" className={labelCls}>
                  Institution <span className="text-muted-foreground font-normal">(optional)</span>
                </label>
                <input
                  id="institution"
                  name="institution"
                  type="text"
                  placeholder="MIT, Stanford…"
                  className={inputCls}
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label htmlFor="password" className={labelCls}>
                Password <span className="text-primary">*</span>
              </label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="new-password"
                required
                placeholder="Minimum 8 characters"
                className={inputCls}
              />
              <p className="text-xs text-muted-foreground mt-1">At least 8 characters</p>
            </div>

            <div className="pt-1">
              <SubmitBtn isSuccessful={isSuccessful} />
            </div>
          </form>

          {/* Trust strip */}
          <div className="mt-7 pt-6 border-t border-border space-y-2">
            {['Free forever — no credit card required', 'Your files and chats are never used to train AI', 'Open-source under Apache 2.0'].map((item) => (
              <div key={item} className="flex items-center gap-2 text-xs text-muted-foreground">
                <CheckCircle2 className="w-3.5 h-3.5 text-primary flex-shrink-0" />
                {item}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
