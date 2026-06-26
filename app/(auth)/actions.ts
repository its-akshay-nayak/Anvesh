'use server';

import { z } from 'zod';

import { createUser, getRealUsers, approveUser, setUserAdmin, getUser } from '@/lib/db/queries';
import { applyDesignatedAdminAccess } from '@/lib/auth/admin-access';
import { registrationLimiter } from '@/lib/rate-limit';
import { auth, signIn, signOut } from './auth';

/**
 * If ALLOWED_EMAIL_DOMAINS is set (comma-separated, e.g. ".edu,.ac.in,myorg.com"),
 * only allow registrations from those domains.
 * An empty / unset value means all domains are allowed.
 */
function isEmailDomainAllowed(email: string): boolean {
  const raw = process.env.ALLOWED_EMAIL_DOMAINS ?? '';
  if (!raw.trim()) return true; // no restriction configured

  const allowed = raw.split(',').map((d) => d.trim().toLowerCase()).filter(Boolean);
  const lower = email.toLowerCase();

  return allowed.some((pattern) => {
    // ".edu" matches any email ending with @*.edu
    if (pattern.startsWith('.')) return lower.endsWith(pattern);
    // "myorg.com" matches @myorg.com exactly
    return lower.endsWith(`@${pattern}`);
  });
}

const authFormSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

const registerFormSchema = authFormSchema.extend({
  name: z.string().min(2).max(128),
  institution: z.string().max(128).optional(),
  role: z.enum(['professor', 'teacher', 'researcher', 'student', 'other']).default('professor'),
});

export interface LoginActionState {
  status: 'idle' | 'in_progress' | 'success' | 'failed' | 'invalid_data';
}

export const login = async (
  _: LoginActionState,
  formData: FormData,
): Promise<LoginActionState> => {
  try {
    const validatedData = authFormSchema.parse({
      email: formData.get('email'),
      password: formData.get('password'),
    });

    const session = await auth();
    if (session?.user?.type === 'guest') {
      await signOut({ redirect: false });
    }

    await signIn('credentials', {
      email: validatedData.email,
      password: validatedData.password,
      redirect: false,
    });

    return { status: 'success' };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { status: 'invalid_data' };
    }

    return { status: 'failed' };
  }
};

export interface RegisterActionState {
  status:
    | 'idle'
    | 'in_progress'
    | 'success'
    | 'failed'
    | 'user_exists'
    | 'invalid_data'
    | 'domain_not_allowed';
}

export const register = async (
  _: RegisterActionState,
  formData: FormData,
): Promise<RegisterActionState> => {
  try {
    const validatedData = registerFormSchema.parse({
      email: formData.get('email'),
      password: formData.get('password'),
      name: formData.get('name'),
      institution: formData.get('institution') || undefined,
      role: formData.get('role') || 'professor',
    });

    // Rate-limit registration attempts per email domain (not full email to avoid PII in Redis)
    const emailDomain = validatedData.email.split('@')[1] ?? 'unknown';
    const rlResult = await registrationLimiter.check(emailDomain);
    if (!rlResult.success) {
      return { status: 'failed' } as RegisterActionState;
    }

    if (!isEmailDomainAllowed(validatedData.email)) {
      return { status: 'domain_not_allowed' } as RegisterActionState;
    }

    const [existingUser] = await getUser(validatedData.email);
    if (existingUser) {
      return { status: 'user_exists' } as RegisterActionState;
    }

    const realUsers = await getRealUsers();
    const isFirstUser = realUsers.length === 0;

    await createUser(validatedData.email, validatedData.password, {
      name: validatedData.name,
      institution: validatedData.institution,
      role: validatedData.role,
    });

    if (isFirstUser) {
      const [newUser] = await getUser(validatedData.email);
      if (newUser) {
        await approveUser(newUser.id);
        await setUserAdmin(newUser.id, true); // first user is platform admin
      }
    }

    await applyDesignatedAdminAccess(validatedData.email);

    const session = await auth();
    if (session?.user?.type === 'guest') {
      await signOut({ redirect: false });
    }

    await signIn('credentials', {
      email: validatedData.email,
      password: validatedData.password,
      redirect: false,
    });

    return { status: 'success' };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { status: 'invalid_data' };
    }
    return { status: 'failed' };
  }
};
