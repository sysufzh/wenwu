import { NextRequest, NextResponse } from 'next/server';
import { getContracts, createContract } from '@/db/contracts';

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const result = getContracts({
      search: sp.get('search') || '',
      page: parseInt(sp.get('page') || '1'),
      limit: parseInt(sp.get('limit') || '20'),
    });
    return NextResponse.json(result);
  } catch { return NextResponse.json({ error: '获取合同列表失败' }, { status: 500 }); }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    if (!body.contract_name || !body.contract_name.trim()) {
      return NextResponse.json({ error: '合同名称不能为空' }, { status: 400 });
    }
    const record = createContract(body);
    return NextResponse.json(record, { status: 201 });
  } catch { return NextResponse.json({ error: '创建失败' }, { status: 500 }); }
}
