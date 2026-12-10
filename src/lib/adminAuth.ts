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

/** Emails allowed to approve orders below the approved rate (MD_EMAILS, comma separated). */
export function mdEmails(): string[] {
  return (process.env.MD_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Below-rate orders need MD approval. When MD_EMAILS is not set, every admin
 * can approve them (the behaviour before this rule existed).
 */
export function canApproveRates(session: Session): boolean {
  const list = mdEmails();
  if (list.length === 0) return true;
  return list.includes((session.user.email || '').toLowerCase());
}
