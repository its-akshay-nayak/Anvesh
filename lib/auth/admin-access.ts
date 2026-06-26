import { approveUser, getUser, setUserAdmin } from '@/lib/db/queries';

/** Comma-separated admin emails in ADMIN_EMAILS (e.g. you@university.edu). */
export function getDesignatedAdminEmails(): string[] {
  const raw = process.env.ADMIN_EMAILS ?? '';
  return raw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isDesignatedAdminEmail(email: string): boolean {
  return getDesignatedAdminEmails().includes(email.trim().toLowerCase());
}

/** Auto-approve and grant admin when email is listed in ADMIN_EMAILS. */
export async function applyDesignatedAdminAccess(email: string): Promise<void> {
  if (!isDesignatedAdminEmail(email)) return;
  const [dbUser] = await getUser(email);
  if (!dbUser) return;
  await approveUser(dbUser.id);
  await setUserAdmin(dbUser.id, true);
}
