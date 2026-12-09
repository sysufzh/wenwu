import { NextRequest, NextResponse } from 'next/server';
import { getTransactionById, updateTransaction, deleteTransaction } from '@/db/transactions';
import { addRepayment, removeRepaymentByTransaction, getLoanRequestById } from '@/db/loans';
import { getSession } from '@/lib/auth';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const transaction = getTransactionById(parseInt(id));
    if (!transaction) {
      return NextResponse.json({ error: '交易记录不存在' }, { status: 404 });
    }
    return NextResponse.json(transaction);
  } catch (error) {
    return NextResponse.json({ error: '获取交易详情失败' }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const nid = parseInt(id);
    const body = await request.json();

    const existing = getTransactionById(nid);
    if (!existing) {
      return NextResponse.json({ error: '交易记录不存在' }, { status: 404 });
    }

    const newLoanId = body.loan_id !== undefined ? body.loan_id : existing.loan_id;
    const newAmount = body.amount !== undefined ? body.amount : existing.amount;

    if (newLoanId) {
      const loan = getLoanRequestById(newLoanId);
      if (!loan || (loan.status !== '已放款' && loan.status !== '已还清')) {
        return NextResponse.json({ error: '所选借款不存在或不可还款' }, { status: 400 });
      }
      let outstanding = loan.amount - loan.repaid_amount;
      if (existing.loan_id === newLoanId) {
        outstanding += existing.amount;
      }
      if (newAmount > outstanding + 1e-9) {
        return NextResponse.json({ error: `还款金额超过未还金额（未还 ${outstanding.toFixed(2)}）` }, { status: 400 });
      }
    }

    if (existing.loan_id) removeRepaymentByTransaction(nid);

    const transaction = updateTransaction(nid, body);
    if (!transaction) {
      return NextResponse.json({ error: '交易记录不存在' }, { status: 404 });
    }

    if (transaction.loan_id) {
      addRepayment(transaction.loan_id, {
        amount: transaction.amount,
        repay_date: transaction.transaction_date,
        handler: transaction.handler,
        remarks: transaction.description,
      }, nid);
    }

    return NextResponse.json(transaction);
  } catch (error) {
    return NextResponse.json({ error: '更新交易失败' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session || session.role !== 'admin') {
      return NextResponse.json({ error: '无权限，仅管理员可删除记录' }, { status: 403 });
    }

    const { id } = await params;
    const nid = parseInt(id);
    const existing = getTransactionById(nid);
    if (!existing) {
      return NextResponse.json({ error: '交易记录不存在' }, { status: 404 });
    }
    if (existing.loan_id) removeRepaymentByTransaction(nid);
    const success = deleteTransaction(nid);
    if (!success) {
      return NextResponse.json({ error: '交易记录不存在' }, { status: 404 });
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: '删除交易失败' }, { status: 500 });
  }
}
