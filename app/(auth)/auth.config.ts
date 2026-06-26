import type { NextAuthConfig } from 'next-auth';

export const authConfig = {
  trustHost: true,
  pages: {
    signIn: '/login',
    newUser: '/dashboard',
    error: '/login',
  },
  providers: [],
  callbacks: {},
} satisfies NextAuthConfig;
