import { timingSafeEqual } from 'crypto';
import { NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import BlogPost from '@/models/BlogPost';

/**
 * Scheduled publish cron endpoint.
 *
 * Call this every 5-15 minutes via an external cron service:
 *   - Vercel Cron (vercel.json)
 *   - cron-job.org (free)
 *   - GitHub Actions schedule
 *
 * Requires CRON_SECRET: send it as `Authorization: Bearer <CRON_SECRET>` (what
 * Vercel Cron sends) or an `x-cron-secret` header. Without CRON_SECRET set the
 * endpoint refuses to run.
 *
 * Example vercel.json:
 *   "crons": [{ "path": "/api/cron/publish-scheduled", "schedule": "0,10,20,30,40,50 * * * *" }]
 */
export async function GET(request: Request) {
  const expected = process.env.CRON_SECRET;
  if (!expected) {
    return NextResponse.json({ message: 'CRON_SECRET is not set' }, { status: 503 });
  }
  const header = request.headers.get('authorization') || '';
  const given = header.startsWith('Bearer ') ? header.slice(7) : request.headers.get('x-cron-secret') || '';
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  }

  try {
    await connectDB();
    const now = new Date();

    const result = await BlogPost.updateMany(
      {
        published: false,
        scheduledPublishAt: { $lte: now },
      },
      {
        $set: { published: true, publishedAt: now },
        $unset: { scheduledPublishAt: '' },
      }
    );

    return NextResponse.json({
      published: result.modifiedCount,
      checkedAt: now.toISOString(),
    });
  } catch (error) {
    console.error('[cron] publish-scheduled failed:', error);
    return NextResponse.json({ message: 'Internal error' }, { status: 500 });
  }
}
