import { NextRequest, NextResponse } from 'next/server';
import { getLoanRequests, createLoanRequest, LoanListParams, getLenderForBorrower } from '@/db/loans';
import { getSession } from '@/lib/auth';

export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: '未登录' }, { status: 401 });

    const sp = request.nextUrl.searchParams;
    const params: LoanListParams = {
      search: sp.get('search') || '',
      status: sp.get('status') || '',
      lender: sp.get('lender') || '',
      borrower: sp.get('borrower') || '',
      dateFrom: sp.get('dateFrom') || '',
      dateTo: sp.get('dateTo') || '',
      page: parseInt(sp.get('page') || '1'),
      limit: parseInt(sp.get('limit') || '20'),
    };
    return NextResponse.json(getLoanRequests(params));
  } catch { return NextResponse.json({ error: '获取借款记录失败' }, { status: 500 }); }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: '未登录' }, { status: 401 });

    const body = await request.json();
    if (!body.borrower || !getLenderForBorrower(body.borrower)) {
      return NextResponse.json({ error: '请选择有效的借款方账户' }, { status: 400 });
    }
    if (!body.amount || body.amount <= 0) {
      return NextResponse.json({ error: '金额必须大于0' }, { status: 400 });
    }

    const record = createLoanRequest({
      ...body,
      applicant: session.displayName || session.username,
    });
    if (!record) return NextResponse.json({ error: '无法创建借款申请' }, { status: 400 });
    return NextResponse.json(record, { status: 201 });
  } catch { return NextResponse.json({ error: '创建借款申请失败' }, { status: 500 }); }
}
