import { NextResponse } from 'next/server';
import { getServerSession, type Session } from 'next-auth';
import { authOptions } from '@/lib/authOptions';

type AdminCheck = { session: Session; response?: never } | { session?: never; response: NextResponse };

/**
 * API routes are not covered by proxy.ts (it only guards /admin pages),
 * so every admin API handler must call this first.
 */
export async function requireAdmin(): Promise<AdminCheck> {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return { response: NextResponse.json({ message: 'Unauthorized' }, { status: 401 }) };
  }
  if (session.user.role !== 'admin') {
    return { response: NextResponse.json({ message: 'Forbidden' }, { status: 403 }) };
  }
  return { session };
}
