import { NextResponse } from 'next/server';
import { getLoanSummary } from '@/db/loans';
import { getSession } from '@/lib/auth';

export async function GET() {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: '未登录' }, { status: 401 });
    return NextResponse.json(getLoanSummary());
  } catch { return NextResponse.json({ error: '获取汇总失败' }, { status: 500 }); }
}
