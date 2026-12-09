'use client';

import { useState, useEffect, useCallback, Suspense, Fragment } from 'react';
import { useSearchParams } from 'next/navigation';

const FLOWS = [
  { lender: '所里', borrower: '队里对公账户' },
  { lender: '队里对公账户', borrower: '项目负责人公账' },
  { lender: '项目负责人公账', borrower: '财务负责人公账' },
] as const;
const BORROWERS = FLOWS.map(f => f.borrower);

function lenderFor(borrower: string): string {
  return FLOWS.find(f => f.borrower === borrower)?.lender || '';
}

interface LoanItem {
  id: number;
  lender: string;
  borrower: string;
  amount: number;
  purpose: string;
  apply_date: string;
  applicant: string;
  status: '待审批' | '已驳回' | '已放款' | '已还清';
  project_lead_name: string;
  project_lead_decision: '' | '通过' | '驳回';
  project_lead_date: string;
  finance_lead_name: string;
  finance_lead_decision: '' | '通过' | '驳回';
  finance_lead_date: string;
  reject_reason: string;
  repaid_amount: number;
}

interface LoanRepayment {
  id: number;
  amount: number;
  repay_date: string;
  handler: string;
  remarks: string;
  transaction_id: number | null;
  cascade: number;
}

interface LoanDetail extends LoanItem {
  repayments: LoanRepayment[];
}

interface SummaryItem {
  account: string;
  borrowed: number;
  repaid: number;
  outstanding: number;
  lent: number;
  lent_outstanding: number;
  balance: number;
}

const emptyForm = {
  borrower: '项目负责人公账',
  amount: '',
  purpose: '',
  apply_date: new Date().toISOString().slice(0, 10),
};

function displayStatus(item: LoanItem): string {
  if (item.status === '已放款' && item.repaid_amount > 0 && item.repaid_amount < item.amount) return '部分还款';
  return item.status;
}

const statusBadge: Record<string, string> = {
  '待审批': 'bg-amber-50 text-amber-700',
  '已放款': 'bg-green-50 text-green-700',
  '部分还款': 'bg-blue-50 text-blue-700',
  '已驳回': 'bg-red-50 text-red-700',
  '已还清': 'bg-stone-100 text-stone-500',
};

const fmt = (n: number) => `¥${n.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}`;

export default function LoanPage() {
  return (
    <Suspense fallback={<div className="text-center py-12 text-stone-400">加载中…</div>}>
      <LoanContent />
    </Suspense>
  );
}

function LoanContent() {
  const searchParams = useSearchParams();
  const [records, setRecords] = useState<LoanItem[]>([]);
  const [summary, setSummary] = useState<SummaryItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(parseInt(searchParams.get('page') || '1'));
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [borrowerFilter, setBorrowerFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const [detailId, setDetailId] = useState<number | null>(null);
  const [detailMap, setDetailMap] = useState<Record<number, LoanDetail>>({});

  const [isAdmin, setIsAdmin] = useState(false);
  const [displayName, setDisplayName] = useState('');

  useEffect(() => {
    fetch('/api/auth/me').then(r => r.json()).then(d => {
      if (d.role === 'admin') setIsAdmin(true);
      setDisplayName(d.displayName || d.username || '');
    });
    fetch('/api/loans/summary').then(r => r.json()).then(d => {
      if (Array.isArray(d)) setSummary(d);
    });
  }, []);

  const fetchRecords = useCallback(async () => {
    setLoading(true);
    const p = new URLSearchParams();
    if (search) p.set('search', search);
    if (statusFilter) p.set('status', statusFilter);
    if (borrowerFilter) p.set('borrower', borrowerFilter);
    p.set('page', String(page));
    const res = await fetch(`/api/loans?${p}`);
    const data = await res.json();
    setRecords(data.data);
    setTotal(data.total);
    setTotalPages(data.totalPages);
    setLoading(false);
  }, [search, statusFilter, borrowerFilter, page]);

  useEffect(() => { fetchRecords(); }, [fetchRecords]);

  const act = async (id: number, action: string, extra?: Record<string, unknown>) => {
    const res = await fetch(`/api/loans/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, ...extra }),
    });
    if (res.ok) {
      fetchRecords();
      fetch('/api/loans/summary').then(r => r.json()).then(d => Array.isArray(d) && setSummary(d));
      if (detailId === id) {
        const dres = await fetch(`/api/loans/${id}`);
        if (dres.ok) {
          const data = await dres.json();
          setDetailMap(m => ({ ...m, [id]: data }));
        }
      }
    } else {
      alert((await res.json()).error || '操作失败');
    }
  };

  const toggleDetail = async (r: LoanItem) => {
    if (detailId === r.id) { setDetailId(null); return; }
    setDetailId(r.id);
    if (!detailMap[r.id]) {
      const res = await fetch(`/api/loans/${r.id}`);
      if (res.ok) {
        const data = await res.json();
        setDetailMap(m => ({ ...m, [r.id]: data }));
      }
    }
  };

  const handleApprove = (r: LoanItem, kind: 'project' | 'finance') => {
    const label = kind === 'project' ? '项目负责人' : '财务负责人';
    const name = window.prompt(`${label}审批人姓名`, displayName || '');
    if (name === null) return;
    if (!name.trim()) { alert('审批人姓名不能为空'); return; }
    act(r.id, `${kind}-approve`, { approver: name.trim() });
  };

  const handleReject = (r: LoanItem, kind: 'project' | 'finance') => {
    const label = kind === 'project' ? '项目负责人' : '财务负责人';
    const reason = window.prompt(`${label}驳回原因`);
    if (reason === null) return;
    if (!reason.trim()) { alert('驳回原因不能为空'); return; }
    const name = window.prompt(`${label}审批人姓名`, displayName || '');
    if (name === null) return;
    if (!name.trim()) { alert('审批人姓名不能为空'); return; }
    act(r.id, `${kind}-reject`, { approver: name.trim(), reject_reason: reason.trim() });
  };

  const handleRepay = (r: LoanItem) => {
    const outstanding = r.amount - (r.repaid_amount || 0);
    const amtStr = window.prompt(`登记还款金额（未还 ${fmt(outstanding)}）`, outstanding > 0 ? String(outstanding) : '');
    if (amtStr === null) return;
    const amt = parseFloat(amtStr);
    if (!amt || amt <= 0) { alert('还款金额必须大于0'); return; }
    if (amt > outstanding + 1e-9) { alert('还款金额不能超过未还金额'); return; }
    const handler = window.prompt('还款经办人', displayName || '');
    if (handler === null) return;
    act(r.id, 'add-repayment', { amount: amt, handler: handler.trim() });
  };

  const handleDelete = async (r: LoanItem) => {
    if (!window.confirm(`确定删除该借款记录吗？相关还款记录将一并删除。`)) return;
    const res = await fetch(`/api/loans/${r.id}`, { method: 'DELETE' });
    if (res.ok) {
      fetchRecords();
      fetch('/api/loans/summary').then(r => r.json()).then(d => Array.isArray(d) && setSummary(d));
      if (detailId === r.id) setDetailId(null);
    } else alert((await res.json()).error || '删除失败');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.amount || parseFloat(form.amount) <= 0) { alert('金额必须大于0'); return; }
    setSaving(true);
    const res = await fetch('/api/loans', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, amount: parseFloat(form.amount) }),
    });
    if (res.ok) {
      setShowForm(false);
      setForm({ ...emptyForm, apply_date: new Date().toISOString().slice(0, 10) });
      fetchRecords();
      fetch('/api/loans/summary').then(r => r.json()).then(d => Array.isArray(d) && setSummary(d));
    } else {
      alert((await res.json()).error || '提交失败');
    }
    setSaving(false);
  };

  const inputCls = 'w-full px-2 py-1.5 border rounded text-sm focus:outline-none focus:ring-2 focus:ring-amber-500';
  const labelCls = 'block text-xs font-medium text-stone-600 mb-1';
  const btn = (cls: string) => `text-xs px-2 py-1 rounded ${cls}`;

  return (
    <div className="max-w-6xl mx-auto space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-stone-800">公账借款</h2>
        <button onClick={() => setShowForm(!showForm)} className="bg-amber-700 text-white px-4 py-2 rounded-lg text-sm hover:bg-amber-800 transition-colors">+ 申请借款</button>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {summary.filter(s => s.account !== '所里').map(s => (
          <div key={s.account} className="bg-white rounded-xl shadow-sm p-4 border border-stone-200">
            <div className="text-sm font-semibold text-amber-800">{s.account}</div>
            <div className="mt-2 grid grid-cols-3 gap-2 text-center">
              <div>
                <div className="text-xs text-stone-500">借款</div>
                <div className="text-sm font-medium text-stone-700">{fmt(s.borrowed)}</div>
              </div>
              <div>
                <div className="text-xs text-stone-500">已还</div>
                <div className="text-sm font-medium text-green-700">{fmt(s.repaid)}</div>
              </div>
              <div>
                <div className="text-xs text-stone-500">未还</div>
                <div className={`text-sm font-medium ${s.outstanding > 0 ? 'text-red-700' : 'text-stone-500'}`}>{fmt(s.outstanding)}</div>
              </div>
            </div>
            <div className="mt-3 pt-3 border-t border-stone-100 flex items-center justify-between">
              <span className="text-xs text-stone-500">余额</span>
              <span className={`text-lg font-bold ${s.balance > 0 ? 'text-amber-700' : s.balance < 0 ? 'text-red-700' : 'text-stone-600'}`}>{fmt(s.balance)}</span>
            </div>
          </div>
        ))}
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white rounded-xl shadow-sm border border-stone-200 p-5 space-y-3">
          <div className="text-sm font-medium text-stone-700 mb-1">申请借款</div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className={labelCls}>借款方账户 <span className="text-red-500">*</span></label>
              <select value={form.borrower} onChange={e => setForm(p => ({ ...p, borrower: e.target.value }))} className={inputCls}>
                {BORROWERS.map(b => <option key={b} value={b}>{b}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>出借方账户</label>
              <input value={lenderFor(form.borrower)} readOnly className="w-full px-2 py-1.5 border rounded text-sm bg-stone-50 text-stone-500" />
            </div>
            <div>
              <label className={labelCls}>金额 <span className="text-red-500">*</span></label>
              <input required type="number" step="0.01" min="0.01" value={form.amount} onChange={e => setForm(p => ({ ...p, amount: e.target.value }))} className={inputCls} placeholder="0.00" />
            </div>
            <div>
              <label className={labelCls}>申请日期</label>
              <input type="date" value={form.apply_date} onChange={e => setForm(p => ({ ...p, apply_date: e.target.value }))} className={inputCls} />
            </div>
            <div className="col-span-2">
              <label className={labelCls}>借款用途</label>
              <input type="text" value={form.purpose} onChange={e => setForm(p => ({ ...p, purpose: e.target.value }))} className={inputCls} placeholder="如采购耗材、劳务费垫付等" />
            </div>
            <div>
              <label className={labelCls}>申请人</label>
              <input value={displayName} readOnly className="w-full px-2 py-1.5 border rounded text-sm bg-stone-50 text-stone-500" />
            </div>
          </div>
          <div className="flex gap-2">
            <button type="submit" disabled={saving} className="bg-amber-700 text-white px-4 py-1.5 rounded text-sm hover:bg-amber-800 disabled:opacity-50">{saving ? '提交中…' : '提交申请'}</button>
            <button type="button" onClick={() => setShowForm(false)} className="px-4 py-1.5 rounded text-sm border border-stone-300 text-stone-600 hover:bg-stone-50">取消</button>
          </div>
        </form>
      )}

      <div className="flex flex-col sm:flex-row gap-2">
        <input type="text" placeholder="搜索用途、申请人、账户…" value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} className="flex-1 px-3 py-2 border rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-amber-500" />
        <select value={borrowerFilter} onChange={e => { setBorrowerFilter(e.target.value); setPage(1); }} className="px-3 py-2 border rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-amber-500">
          <option value="">全部账户</option>
          {BORROWERS.map(b => <option key={b} value={b}>{b}</option>)}
        </select>
        <select value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1); }} className="px-3 py-2 border rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-amber-500">
          <option value="">全部状态</option>
          <option value="待审批">待审批</option>
          <option value="已放款">已放款</option>
          <option value="已驳回">已驳回</option>
          <option value="已还清">已还清</option>
        </select>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-stone-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-stone-50 border-b border-stone-200">
              <tr>
                <th className="text-left px-4 py-3 font-medium text-stone-600">借款方</th>
                <th className="text-left px-4 py-3 font-medium text-stone-600 hidden md:table-cell">出借方</th>
                <th className="text-right px-4 py-3 font-medium text-stone-600">金额</th>
                <th className="text-right px-4 py-3 font-medium text-stone-600 hidden sm:table-cell">已还</th>
                <th className="text-right px-4 py-3 font-medium text-stone-600 hidden sm:table-cell">未还</th>
                <th className="text-left px-4 py-3 font-medium text-stone-600 hidden lg:table-cell">用途</th>
                <th className="text-left px-4 py-3 font-medium text-stone-600 hidden md:table-cell">申请人</th>
                <th className="text-center px-4 py-3 font-medium text-stone-600">状态</th>
                <th className="text-right px-4 py-3 font-medium text-stone-600">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {loading ? (
                <tr><td colSpan={9} className="px-4 py-12 text-center text-stone-400">加载中…</td></tr>
              ) : records.length === 0 ? (
                <tr><td colSpan={9} className="px-4 py-12 text-center text-stone-400">暂无记录</td></tr>
              ) : records.map(r => {
                const open = detailId === r.id;
                const detail = detailMap[r.id];
                const dstatus = displayStatus(r);
                const outstanding = r.amount - (r.repaid_amount || 0);
                return (
                  <Fragment key={r.id}>
                    <tr className="hover:bg-stone-50 align-top">
                      <td className="px-4 py-3 text-stone-800 font-medium whitespace-nowrap">{r.borrower}</td>
                      <td className="px-4 py-3 text-stone-600 hidden md:table-cell whitespace-nowrap">{r.lender}</td>
                      <td className="px-4 py-3 text-right font-medium whitespace-nowrap text-stone-800">{fmt(r.amount)}</td>
                      <td className="px-4 py-3 text-right text-green-700 hidden sm:table-cell whitespace-nowrap">{fmt(r.repaid_amount || 0)}</td>
                      <td className="px-4 py-3 text-right text-red-700 hidden sm:table-cell whitespace-nowrap">{fmt(outstanding)}</td>
                      <td className="px-4 py-3 text-stone-600 hidden lg:table-cell max-w-40 truncate">{r.purpose || '-'}</td>
                      <td className="px-4 py-3 text-stone-600 hidden md:table-cell whitespace-nowrap">{r.applicant || '-'}</td>
                      <td className="px-4 py-3 text-center">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusBadge[dstatus] || 'bg-stone-100 text-stone-600'}`}>{dstatus}</span>
                        {r.status === '已驳回' && r.reject_reason && (
                          <div className="text-xs text-red-600 mt-1">{r.reject_reason}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1 flex-wrap">
                          <button onClick={() => toggleDetail(r)} className={btn('bg-stone-100 text-stone-700 hover:bg-stone-200')}>{open ? '收起' : '详情'}</button>
                          {r.status === '已放款' && outstanding > 0 && (
                            <button onClick={() => handleRepay(r)} className={btn('bg-blue-50 text-blue-700 hover:bg-blue-100')}>登记还款</button>
                          )}
                          {isAdmin && (
                            <button onClick={() => handleDelete(r)} className={btn('bg-red-50 text-red-700 hover:bg-red-100')}>删除</button>
                          )}
                        </div>
                      </td>
                    </tr>
                    {open && (
                      <tr className="bg-stone-50/50">
                        <td colSpan={9} className="px-4 py-3">
                          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 text-sm">
                            <div>
                              <div className="text-xs text-stone-400">借款用途</div>
                              <div className="text-stone-700">{r.purpose || '—'}</div>
                            </div>
                            <div>
                              <div className="text-xs text-stone-400">申请日期</div>
                              <div className="text-stone-700">{r.apply_date || '—'}</div>
                            </div>
                            <div>
                              <div className="text-xs text-stone-400">项目负责人审批</div>
                              <div className="text-stone-700">
                                {r.project_lead_decision ? `${r.project_lead_name} · ${r.project_lead_decision}${r.project_lead_date ? ' · ' + r.project_lead_date : ''}` : '待审批'}
                              </div>
                            </div>
                            <div>
                              <div className="text-xs text-stone-400">财务负责人审批</div>
                              <div className="text-stone-700">
                                {r.finance_lead_decision ? `${r.finance_lead_name} · ${r.finance_lead_decision}${r.finance_lead_date ? ' · ' + r.finance_lead_date : ''}` : '待审批'}
                              </div>
                            </div>
                          </div>

                          {r.status === '待审批' && (
                            <div className="mt-3 flex flex-wrap gap-2">
                              {!r.project_lead_decision && (
                                <span className="inline-flex items-center gap-1">
                                  <span className="text-xs text-stone-500">项目负责人：</span>
                                  <button onClick={() => handleApprove(r, 'project')} className={btn('bg-green-50 text-green-700 hover:bg-green-100')}>通过</button>
                                  <button onClick={() => handleReject(r, 'project')} className={btn('bg-red-50 text-red-700 hover:bg-red-100')}>驳回</button>
                                </span>
                              )}
                              {!r.finance_lead_decision && (
                                <span className="inline-flex items-center gap-1">
                                  <span className="text-xs text-stone-500">财务负责人：</span>
                                  <button onClick={() => handleApprove(r, 'finance')} className={btn('bg-green-50 text-green-700 hover:bg-green-100')}>通过</button>
                                  <button onClick={() => handleReject(r, 'finance')} className={btn('bg-red-50 text-red-700 hover:bg-red-100')}>驳回</button>
                                </span>
                              )}
                            </div>
                          )}

                          <div className="mt-3">
                            <div className="text-xs text-stone-400 mb-1">还款明细</div>
                            {detail && detail.repayments.length > 0 ? (
                              <div className="space-y-1">
                                {detail.repayments.map(rp => (
                                  <div key={rp.id} className="flex justify-between text-sm">
                                    <span className="text-stone-600">
                                      {rp.repay_date}{rp.handler ? ` · ${rp.handler}` : ''}
                                      {rp.cascade === 1 ? (
                                        <span className="text-xs text-amber-600 ml-1">级联转还</span>
                                      ) : null}
                                      {rp.transaction_id ? (
                                        <span className="text-xs text-blue-600 ml-1">工作账本#{rp.transaction_id}</span>
                                      ) : null}
                                    </span>
                                    <span className="text-green-700 font-medium">{fmt(rp.amount)}</span>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <div className="text-xs text-stone-400">暂无还款记录</div>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t text-sm">
            <span className="text-stone-500">共 {total} 条</span>
            <div className="flex gap-1">
              <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="px-3 py-1 rounded border disabled:opacity-30 hover:bg-stone-100">上一页</button>
              <span className="px-3 py-1 text-stone-600">{page}/{totalPages}</span>
              <button disabled={page >= totalPages} onClick={() => setPage(page + 1)} className="px-3 py-1 rounded border disabled:opacity-30 hover:bg-stone-100">下一页</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
