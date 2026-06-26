import { compare } from 'bcrypt-ts';
import NextAuth, { type DefaultSession } from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import Google from 'next-auth/providers/google';
import { createGuestUser, createUser, getRealUsers, getUser, approveUser, setUserAdmin } from '@/lib/db/queries';
import { applyDesignatedAdminAccess } from '@/lib/auth/admin-access';
import { isGoogleAuthConfigured } from '@/lib/auth/google';
import { authConfig } from './auth.config';
import { DUMMY_PASSWORD, guestRegex } from '@/lib/constants';
import type { DefaultJWT } from 'next-auth/jwt';

export type UserType = 'guest' | 'regular';

declare module 'next-auth' {
  interface Session extends DefaultSession {
    user: {
      id: string;
      type: UserType;
      isApproved: boolean;
      isAdmin: boolean;
    } & DefaultSession['user'];
  }

  interface User {
    id?: string;
    email?: string | null;
    type: UserType;
    isApproved?: boolean;
    isAdmin?: boolean;
  }
}

declare module 'next-auth/jwt' {
  interface JWT extends DefaultJWT {
    id: string;
    type: UserType;
    isApproved: boolean;
    isAdmin: boolean;
  }
}

export const {
  handlers: { GET, POST },
  auth,
  signIn,
  signOut,
} = NextAuth({
  ...authConfig,
  providers: [
    ...(isGoogleAuthConfigured()
      ? [
          Google({
            clientId: process.env.GOOGLE_CLIENT_ID as string,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
            allowDangerousEmailAccountLinking: true,
            authorization: {
              params: {
                // Always show Google's account picker ("Use another account")
                prompt: 'select_account',
              },
            },
          }),
        ]
      : []),

    // ── Email + Password ──────────────────────────────────────
    Credentials({
      credentials: {},
      async authorize({ email, password }: any) {
        const users = await getUser(email);

        if (users.length === 0) {
          await compare(password, DUMMY_PASSWORD);
          return null;
        }

        const [user] = users;

        if (!user.password) {
          await compare(password, DUMMY_PASSWORD);
          return null;
        }

        const passwordsMatch = await compare(password, user.password);
        if (!passwordsMatch) return null;

        return { ...user, type: 'regular' };
      },
    }),

    // ── Guest (anonymous) ─────────────────────────────────────
    Credentials({
      id: 'guest',
      credentials: {},
      async authorize() {
        const [guestUser] = await createGuestUser();
        return { ...guestUser, type: 'guest' };
      },
    }),
  ],
  callbacks: {
    async signIn({ user, account }) {
      if (account?.provider === 'google' && user.email) {
        const existing = await getUser(user.email);
        if (existing.length === 0) {
          // Count only real (non-guest) users that already exist
          const realUsers = await getRealUsers();
          const isFirstUser = realUsers.length === 0;

          await createUser(user.email, crypto.randomUUID(), {
            name: user.name ?? undefined,
            institution: undefined,
            role: 'professor',
          });

          // First real user on the platform gets full admin access automatically
          const [newUser] = await getUser(user.email);
          if (newUser) {
            if (isFirstUser) {
              await approveUser(newUser.id);
              await setUserAdmin(newUser.id, true);
            }
          }
        }
        await applyDesignatedAdminAccess(user.email);
      }
      return true;
    },

    async jwt({ token, user, account }) {
      if (user) {
        token.id = user.id as string;
        token.type = (user.type as UserType) ?? 'regular';
      }

      // On Google sign-in the user object may not carry the DB id yet
      if (account?.provider === 'google' && token.email) {
        const [dbUser] = await getUser(token.email as string);
        if (dbUser) {
          token.id = dbUser.id;
          token.type = 'regular';
        }
      }

      if (token.email && guestRegex.test(token.email as string)) {
        token.type = 'guest';
        token.isApproved = false;
        token.isAdmin = false;
      } else if (token.email) {
        await applyDesignatedAdminAccess(token.email as string);
        const [dbUser] = await getUser(token.email as string);
        if (dbUser) {
          token.id = dbUser.id;
          token.type = 'regular';
          token.isApproved = dbUser.isApproved;
          token.isAdmin = dbUser.isAdmin;
        }
      }

      return token;
    },

    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id;
        session.user.type = token.type;
        session.user.isApproved = token.isApproved ?? false;
        session.user.isAdmin = token.isAdmin ?? false;
      }
      return session;
    },
  },
});
