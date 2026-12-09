import { NextResponse } from 'next/server';
import { getContractReminders } from '@/db/contracts';
import { getSession } from '@/lib/auth';

export async function GET() {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: '未登录' }, { status: 401 });
    return NextResponse.json(getContractReminders());
  } catch { return NextResponse.json({ error: '获取提醒失败' }, { status: 500 }); }
}
