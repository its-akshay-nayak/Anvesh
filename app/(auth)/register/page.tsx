import { isGoogleAuthConfigured } from '@/lib/auth/google';
import { RegisterPageClient } from './register-client';

export default function RegisterPage() {
  return <RegisterPageClient googleAuthEnabled={isGoogleAuthConfigured()} />;
}
