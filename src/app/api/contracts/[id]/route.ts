import { NextRequest, NextResponse } from 'next/server';
import { getContractById, updateContract, deleteContract } from '@/db/contracts';
import { getSession } from '@/lib/auth';

export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const r = getContractById(parseInt(id));
    if (!r) return NextResponse.json({ error: '合同不存在' }, { status: 404 });
    return NextResponse.json(r);
  } catch { return NextResponse.json({ error: '获取失败' }, { status: 500 }); }
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = await request.json();
    if (body.contract_name !== undefined && !String(body.contract_name).trim()) {
      return NextResponse.json({ error: '合同名称不能为空' }, { status: 400 });
    }
    const r = updateContract(parseInt(id), body);
    if (!r) return NextResponse.json({ error: '合同不存在' }, { status: 404 });
    return NextResponse.json(r);
  } catch { return NextResponse.json({ error: '更新失败' }, { status: 500 }); }
}

export async function DELETE(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getSession();
    if (!session || session.role !== 'admin') {
      return NextResponse.json({ error: '无权限，仅管理员可删除记录' }, { status: 403 });
    }

    const { id } = await params;
    if (!deleteContract(parseInt(id))) return NextResponse.json({ error: '合同不存在' }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch { return NextResponse.json({ error: '删除失败' }, { status: 500 }); }
}
