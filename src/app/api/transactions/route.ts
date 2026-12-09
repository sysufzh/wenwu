import { NextRequest, NextResponse } from 'next/server';
import { getTransactions, createTransaction, TransactionListParams } from '@/db/transactions';
import { addRepayment, getLoanRequestById } from '@/db/loans';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const typeParam = searchParams.get('type') || '';
    const ledgerParam = searchParams.get('ledgerType') || '';
    const sortOrderRaw = searchParams.get('sortOrder') || '';
    const sortOrder = sortOrderRaw === 'asc' || sortOrderRaw === 'desc' ? sortOrderRaw : 'desc';
    const params: TransactionListParams = {
      search: searchParams.get('search') || '',
      type: (typeParam === '收入' || typeParam === '支出') ? typeParam : '',
      category: searchParams.get('category') || '',
      fundingSource: searchParams.get('fundingSource') || '',
      ledgerType: (ledgerParam === '生活' || ledgerParam === '工作') ? ledgerParam : '',
      dateFrom: searchParams.get('dateFrom') || '',
      dateTo: searchParams.get('dateTo') || '',
      page: parseInt(searchParams.get('page') || '1'),
      limit: parseInt(searchParams.get('limit') || '20'),
      sortField: searchParams.get('sortField') || '',
      sortOrder: sortOrder as 'asc' | 'desc',
    };
    const result = getTransactions(params);
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ error: '获取交易列表失败' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    if (!body.transaction_date) {
      return NextResponse.json({ error: '日期不能为空' }, { status: 400 });
    }
    if (!body.type) {
      return NextResponse.json({ error: '类型不能为空' }, { status: 400 });
    }
    if (!body.amount || body.amount <= 0) {
      return NextResponse.json({ error: '金额必须大于0' }, { status: 400 });
    }

    if (body.loan_id) {
      const loan = getLoanRequestById(body.loan_id);
      if (!loan || (loan.status !== '已放款' && loan.status !== '已还清')) {
        return NextResponse.json({ error: '所选借款不存在或不可还款' }, { status: 400 });
      }
      const outstanding = loan.amount - loan.repaid_amount;
      if (body.amount > outstanding + 1e-9) {
        return NextResponse.json({ error: `还款金额超过未还金额（未还 ${outstanding.toFixed(2)}）` }, { status: 400 });
      }
    }

    const transaction = createTransaction(body);

    if (body.loan_id) {
      addRepayment(body.loan_id, {
        amount: body.amount,
        repay_date: body.transaction_date,
        handler: body.handler,
        remarks: body.description,
      }, transaction.id);
    }

    return NextResponse.json(transaction, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: '创建交易失败' }, { status: 500 });
  }
}
