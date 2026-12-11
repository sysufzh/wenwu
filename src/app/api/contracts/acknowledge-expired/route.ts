import { NextRequest, NextResponse } from 'next/server';
import { acknowledgeExpiredContracts } from '@/db/contracts';
import { getSession } from '@/lib/auth';

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session || session.role !== 'admin') {
      return NextResponse.json({ error: '无权限，仅管理员可确认' }, { status: 403 });
    }

    const body = await request.json();
    const ids: number[] = Array.isArray(body.ids)
      ? body.ids.filter((n: unknown) => Number.isInteger(n) && (n as number) > 0)
      : [];
    if (ids.length === 0) {
      return NextResponse.json({ error: '请选择要确认的合同' }, { status: 400 });
    }

    const count = acknowledgeExpiredContracts(ids);
    return NextResponse.json({ success: true, count });
  } catch {
    return NextResponse.json({ error: '确认失败' }, { status: 500 });
  }
}
