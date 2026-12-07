import { NextRequest, NextResponse } from 'next/server';
import {
  getLoanRequestById,
  projectApprove,
  projectReject,
  financeApprove,
  financeReject,
  addRepayment,
  deleteLoanRequest,
} from '@/db/loans';
import { getSession } from '@/lib/auth';

export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: '未登录' }, { status: 401 });

    const { id } = await params;
    const r = getLoanRequestById(parseInt(id));
    if (!r) return NextResponse.json({ error: '记录不存在' }, { status: 404 });
    return NextResponse.json(r);
  } catch { return NextResponse.json({ error: '获取失败' }, { status: 500 }); }
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: '未登录' }, { status: 401 });

    const { id } = await params;
    const body = await request.json();
    const nid = parseInt(id);
    const approver = (body.approver || session.displayName || session.username || '').trim();

    switch (body.action) {
      case 'project-approve': {
        if (!approver) return NextResponse.json({ error: '请填写审批人姓名' }, { status: 400 });
        const r = projectApprove(nid, approver);
        if (!r) return NextResponse.json({ error: '无法通过该申请' }, { status: 400 });
        return NextResponse.json(r);
      }
      case 'project-reject': {
        if (!approver) return NextResponse.json({ error: '请填写审批人姓名' }, { status: 400 });
        if (!body.reject_reason || !body.reject_reason.trim()) {
          return NextResponse.json({ error: '请填写驳回原因' }, { status: 400 });
        }
        const r = projectReject(nid, approver, body.reject_reason.trim());
        if (!r) return NextResponse.json({ error: '无法驳回该申请' }, { status: 400 });
        return NextResponse.json(r);
      }
      case 'finance-approve': {
        if (!approver) return NextResponse.json({ error: '请填写审批人姓名' }, { status: 400 });
        const r = financeApprove(nid, approver);
        if (!r) return NextResponse.json({ error: '无法通过该申请' }, { status: 400 });
        return NextResponse.json(r);
      }
      case 'finance-reject': {
        if (!approver) return NextResponse.json({ error: '请填写审批人姓名' }, { status: 400 });
        if (!body.reject_reason || !body.reject_reason.trim()) {
          return NextResponse.json({ error: '请填写驳回原因' }, { status: 400 });
        }
        const r = financeReject(nid, approver, body.reject_reason.trim());
        if (!r) return NextResponse.json({ error: '无法驳回该申请' }, { status: 400 });
        return NextResponse.json(r);
      }
      case 'add-repayment': {
        if (!body.amount || body.amount <= 0) {
          return NextResponse.json({ error: '还款金额必须大于0' }, { status: 400 });
        }
        const r = addRepayment(nid, {
          amount: body.amount,
          repay_date: body.repay_date,
          handler: body.handler,
          remarks: body.remarks,
        });
        if (!r) return NextResponse.json({ error: '无法登记还款' }, { status: 400 });
        return NextResponse.json(r);
      }
      default:
        return NextResponse.json({ error: '未知操作' }, { status: 400 });
    }
  } catch { return NextResponse.json({ error: '操作失败' }, { status: 500 }); }
}

export async function DELETE(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: '未登录' }, { status: 401 });
    if (session.role !== 'admin') return NextResponse.json({ error: '无权限' }, { status: 403 });

    const { id } = await params;
    const success = deleteLoanRequest(parseInt(id));
    if (!success) return NextResponse.json({ error: '记录不存在' }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch { return NextResponse.json({ error: '删除失败' }, { status: 500 }); }
}
