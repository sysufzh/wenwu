import { NextResponse } from 'next/server';
import { getOutstandingLoans } from '@/db/loans';
import { getSession } from '@/lib/auth';

export async function GET() {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: '未登录' }, { status: 401 });
    return NextResponse.json(getOutstandingLoans());
  } catch { return NextResponse.json({ error: '获取未还借款失败' }, { status: 500 }); }
}
