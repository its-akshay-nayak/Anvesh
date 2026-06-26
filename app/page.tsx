import { auth } from './(auth)/auth';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import {
  GraduationCap, BookOpen, Users, Zap, ShieldCheck,
  Globe, ArrowRight, CheckCircle2, MessageSquare, Sparkles,
} from 'lucide-react';

export default async function Page() {
  const session = await auth();
  if (session?.user && session.user.type !== 'guest') {
    redirect('/dashboard');
  }

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col overflow-hidden">

      {/* ── Navbar ── */}
      <header className="border-b border-border/60 bg-background/80 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5 font-bold text-lg tracking-tight">
            <div className="w-8 h-8 rounded-xl gradient-teal flex items-center justify-center shadow-sm">
              <GraduationCap className="w-4 h-4 text-background" />
            </div>
            <span>AnveshAI</span>
          </div>
          <nav className="hidden sm:flex items-center gap-6 text-sm text-muted-foreground">
            <Link href="#features" className="hover:text-foreground transition-colors">Features</Link>
            <Link href="/register" className="hover:text-foreground transition-colors">Docs</Link>
          </nav>
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors px-3 py-1.5"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="text-sm px-4 py-2 rounded-lg gradient-teal text-background font-semibold hover:opacity-90 transition-opacity shadow-sm"
            >
              Get started free
            </Link>
          </div>
        </div>
      </header>

      {/* ── Hero ── */}
      <section className="relative flex flex-col items-center justify-center text-center px-6 pt-28 pb-24 overflow-hidden">
        {/* Grid background */}
        <div className="absolute inset-0 bg-grid opacity-40 pointer-events-none" />
        {/* Radial glow */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[400px] rounded-full bg-primary/10 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col items-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-primary/30 bg-primary/10 text-primary text-xs font-semibold mb-8">
            <Sparkles className="w-3 h-3" />
            Open-source · Free · No student login required
          </div>

          <h1 className="text-5xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight max-w-4xl mb-6 leading-[1.08]">
            Build AI course assistants
            <br />
            <span className="text-primary teal-text-glow">students will actually use</span>
          </h1>

          <p className="text-lg sm:text-xl text-muted-foreground max-w-2xl mb-10 leading-relaxed">
            Upload lecture notes, papers, and slides. Share one link. Students chat with your course material instantly — no account, no friction, no cost.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/register"
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl gradient-teal text-background font-bold text-sm hover:opacity-90 transition-all teal-glow"
            >
              Create your first chatbot
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl border border-border hover:border-primary/50 hover:bg-secondary font-semibold text-sm transition-all"
            >
              Sign in
            </Link>
          </div>

          {/* Social proof */}
          <div className="flex flex-wrap items-center justify-center gap-6 mt-12 text-xs text-muted-foreground">
            {[
              ['Apache 2.0', '— fully open source'],
              ['pgvector RAG', '— private knowledge base'],
              ['No student login', '— zero friction'],
            ].map(([label, sub]) => (
              <div key={label} className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-primary" />
                <span className="text-foreground/80 font-medium">{label}</span>
                <span>{sub}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── How it works ── */}
      <section className="max-w-6xl mx-auto px-6 pb-20 w-full">
        <div className="grid sm:grid-cols-3 gap-4 mb-4">
          {[
            { step: '01', title: 'Upload course material', desc: 'Add PDFs, slides, papers, or paste a URL to crawl. AnveshAI ingests and indexes everything.' },
            { step: '02', title: 'Configure your assistant', desc: 'Write a system prompt, choose an open-source LLM, set conversation starters, and go live in one click.' },
            { step: '03', title: 'Share with students', desc: 'Copy a link. Students chat instantly — no login, no download, multilingual by default.' },
          ].map(({ step, title, desc }) => (
            <div key={step} className="bg-card border border-border rounded-2xl p-6 relative overflow-hidden group hover:border-primary/40 transition-colors">
              <div className="text-5xl font-black text-primary/10 group-hover:text-primary/20 transition-colors absolute top-4 right-5 select-none font-mono">
                {step}
              </div>
              <div className="w-8 h-8 rounded-lg gradient-teal flex items-center justify-center mb-4 text-background text-xs font-bold">
                {step}
              </div>
              <h3 className="font-bold text-base mb-2">{title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Features ── */}
      <section id="features" className="max-w-6xl mx-auto px-6 pb-24 w-full">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-extrabold mb-3">Everything a professor needs</h2>
          <p className="text-muted-foreground max-w-xl mx-auto">Built for real classrooms. Obsessed with privacy, openness, and zero friction for students.</p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            {
              icon: <BookOpen className="w-5 h-5" />,
              color: 'text-primary',
              bg: 'bg-primary/10',
              title: 'Upload any course material',
              desc: 'PDFs, slides, papers, live URLs — the AI learns from your content, not generic internet data.',
            },
            {
              icon: <Users className="w-5 h-5" />,
              color: 'text-emerald-400',
              bg: 'bg-emerald-400/10',
              title: 'Students need no login',
              desc: 'Share a link. Students open it and start asking questions immediately. No signup friction.',
            },
            {
              icon: <Globe className="w-5 h-5" />,
              color: 'text-sky-400',
              bg: 'bg-sky-400/10',
              title: 'Multilingual by default',
              desc: 'Students write in Spanish, Hindi, French — the AI detects the language and responds in kind.',
            },
            {
              icon: <ShieldCheck className="w-5 h-5" />,
              color: 'text-violet-400',
              bg: 'bg-violet-400/10',
              title: 'Privacy-first',
              desc: 'Files stay private. Student chats are never used to train AI models. GDPR-friendly.',
            },
            {
              icon: <Zap className="w-5 h-5" />,
              color: 'text-amber-400',
              bg: 'bg-amber-400/10',
              title: 'Student Study Mode',
              desc: 'Students personalise their session — choose focus area, difficulty level, and response style.',
            },
            {
              icon: <MessageSquare className="w-5 h-5" />,
              color: 'text-rose-400',
              bg: 'bg-rose-400/10',
              title: 'Open-source LLMs',
              desc: 'LLaMA 3, Mixtral, Gemma, DeepSeek via Groq & Together AI. Zero vendor lock-in.',
            },
          ].map((f) => (
            <div
              key={f.title}
              className="bg-card border border-border rounded-2xl p-6 hover:border-primary/30 hover:bg-secondary/50 transition-all group"
            >
              <div className={`w-10 h-10 rounded-xl ${f.bg} ${f.color} flex items-center justify-center mb-4`}>
                {f.icon}
              </div>
              <h3 className="font-bold mb-2">{f.title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="relative overflow-hidden border-t border-border">
        <div className="absolute inset-0 bg-grid opacity-20 pointer-events-none" />
        <div className="absolute inset-0 bg-gradient-to-b from-primary/5 to-transparent pointer-events-none" />
        <div className="relative max-w-3xl mx-auto px-6 py-20 text-center">
          <h2 className="text-4xl font-extrabold mb-4">
            Ready to transform how students learn?
          </h2>
          <p className="text-muted-foreground text-lg mb-8">
            Free to use. No credit card. Takes under 5 minutes to set up.
          </p>
          <Link
            href="/register"
            className="inline-flex items-center gap-2 px-8 py-4 rounded-xl gradient-teal text-background font-bold hover:opacity-90 transition-all teal-glow text-base"
          >
            Get started for free
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="border-t border-border/60 bg-background">
        <div className="max-w-6xl mx-auto px-6 py-6 flex flex-wrap items-center justify-between gap-4 text-sm text-muted-foreground">
          <div className="flex items-center gap-2 font-semibold text-foreground">
            <GraduationCap className="w-4 h-4 text-primary" />
            AnveshAI
            <span className="font-normal text-muted-foreground ml-1">— Apache 2.0 open source</span>
          </div>
          <div className="flex gap-6">
            <Link href="/login" className="hover:text-foreground transition-colors">Sign in</Link>
            <Link href="/register" className="hover:text-foreground transition-colors">Register</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
