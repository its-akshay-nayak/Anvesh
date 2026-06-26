import { isGoogleAuthConfigured } from '@/lib/auth/google';
import { LoginPageClient } from './login-client';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const { callbackUrl } = await searchParams;
  return (
    <LoginPageClient
      googleAuthEnabled={isGoogleAuthConfigured()}
      callbackUrl={callbackUrl ?? '/dashboard'}
    />
  );
}
