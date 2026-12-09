'use client';

import { useState, useEffect, useCallback, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';

interface Contract {
  id: number;
  contract_number: string;
  contract_name: string;
  counterparty: string;
  sign_date: string;
  expiry_date: string;
  amount: number;
  handler: string;
  remarks: string;
}

const emptyForm = {
  contract_number: '',
  contract_name: '',
  counterparty: '',
  sign_date: '',
  expiry_date: '',
  amount: '',
  handler: '',
  remarks: '',
};

const fmt = (n: number) => n ? `¥${n.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}` : '-';

function localDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function expiryStatus(expiry_date: string): 'expired' | 'expiring' | 'normal' {
  if (!expiry_date) return 'normal';
  const today = new Date();
  const todayStr = localDateStr(today);
  const plus15 = new Date(today);
  plus15.setDate(today.getDate() + 15);
  const plus15Str = localDateStr(plus15);
  if (expiry_date < todayStr) return 'expired';
  if (expiry_date <= plus15Str) return 'expiring';
  return 'normal';
}

export default function ContractsPage() {
  return (
    <Suspense fallback={<div className="text-center py-12 text-stone-400">加载中…</div>}>
      <ContractsContent />
    </Suspense>
  );
}

function ContractsContent() {
  const searchParams = useSearchParams();
  const [records, setRecords] = useState<Contract[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(parseInt(searchParams.get('page') || '1'));
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch('/api/auth/me').then(r => r.json()).then(d => { if (d.role === 'admin') setIsAdmin(true); });
  }, []);

  const fetchRecords = useCallback(async () => {
    setLoading(true);
    const p = new URLSearchParams();
    if (search) p.set('search', search);
    p.set('page', String(page));
    const res = await fetch(`/api/contracts?${p}`);
    const data = await res.json();
    setRecords(data.data);
    setTotal(data.total);
    setTotalPages(data.totalPages);
    setLoading(false);
  }, [search, page]);

  useEffect(() => { fetchRecords(); }, [fetchRecords]);

  const handleDelete = async (id: number) => {
    if (!confirm('确定删除？')) return;
    const res = await fetch(`/api/contracts/${id}`, { method: 'DELETE' });
    if (!res.ok) alert((await res.json()).error || '删除失败');
    fetchRecords();
  };

  const openEdit = (r: Contract) => {
    setEditingId(r.id);
    setForm({
      contract_number: r.contract_number,
      contract_name: r.contract_name,
      counterparty: r.counterparty,
      sign_date: r.sign_date,
      expiry_date: r.expiry_date,
      amount: r.amount ? String(r.amount) : '',
      handler: r.handler,
      remarks: r.remarks,
    });
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.contract_name.trim()) { alert('合同名称不能为空'); return; }
    setSaving(true);
    const payload = { ...form, amount: parseFloat(form.amount) || 0 };
    const res = editingId
      ? await fetch(`/api/contracts/${editingId}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      : await fetch('/api/contracts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    if (res.ok) {
      if (editingId) {
        setEditingId(null);
        setShowForm(false);
      } else {
        setForm(p => ({ ...p, remarks: '' }));
      }
      fetchRecords();
    } else { alert((await res.json()).error || '保存失败'); }
    setSaving(false);
  };

  const inputCls = 'w-full px-2 py-1.5 border rounded text-sm focus:outline-none focus:ring-2 focus:ring-amber-500';

  return (
    <div className="max-w-6xl mx-auto space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-stone-800">合同台账</h2>
        <button onClick={() => { if (showForm && !editingId) setShowForm(false); else { setEditingId(null); setForm({ ...emptyForm }); setShowForm(true); } }} className="bg-amber-700 text-white px-4 py-2 rounded-lg text-sm hover:bg-amber-800 transition-colors">+ 新建合同</button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white rounded-xl shadow-sm border border-stone-200 p-5 space-y-3">
          <h3 className="font-semibold text-stone-800">{editingId ? '编辑合同' : '新建合同'}</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-stone-600 mb-1">合同编号</label>
              <input value={form.contract_number} onChange={e => setForm(p => ({ ...p, contract_number: e.target.value }))} className={inputCls} placeholder="如 HT-2026-001" />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-600 mb-1">合同名称 <span className="text-red-500">*</span></label>
              <input required value={form.contract_name} onChange={e => setForm(p => ({ ...p, contract_name: e.target.value }))} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-600 mb-1">对方单位</label>
              <input value={form.counterparty} onChange={e => setForm(p => ({ ...p, counterparty: e.target.value }))} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-600 mb-1">签订日期</label>
              <input type="date" value={form.sign_date} onChange={e => setForm(p => ({ ...p, sign_date: e.target.value }))} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-600 mb-1">到期日期</label>
              <input type="date" value={form.expiry_date} onChange={e => setForm(p => ({ ...p, expiry_date: e.target.value }))} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-600 mb-1">合同金额</label>
              <input type="number" step="0.01" min="0" value={form.amount} onChange={e => setForm(p => ({ ...p, amount: e.target.value }))} className={inputCls} placeholder="0.00" />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-600 mb-1">经办人</label>
              <input value={form.handler} onChange={e => setForm(p => ({ ...p, handler: e.target.value }))} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-600 mb-1">备注</label>
              <input value={form.remarks} onChange={e => setForm(p => ({ ...p, remarks: e.target.value }))} className={inputCls} />
            </div>
          </div>
          <div className="flex gap-2 items-center">
            <button type="submit" disabled={saving} className="bg-amber-700 text-white px-4 py-1.5 rounded text-sm hover:bg-amber-800 disabled:opacity-50">{saving ? '保存中…' : '保存'}</button>
            <button type="button" onClick={() => { setShowForm(false); setEditingId(null); }} className="px-4 py-1.5 rounded text-sm border border-stone-300 text-stone-600 hover:bg-stone-50">取消</button>
          </div>
        </form>
      )}

      <div className="flex gap-2">
        <input type="text" placeholder="搜索合同名称、编号、对方单位、经办人…" value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} className="flex-1 px-3 py-2 border rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-amber-500" />
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-stone-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-stone-50 border-b border-stone-200">
              <tr>
                <th className="text-left px-3 py-3 font-medium text-stone-600">编号</th>
                <th className="text-left px-3 py-3 font-medium text-stone-600">名称</th>
                <th className="text-left px-3 py-3 font-medium text-stone-600 hidden md:table-cell">对方单位</th>
                <th className="text-left px-3 py-3 font-medium text-stone-600 hidden lg:table-cell">签订日期</th>
                <th className="text-left px-3 py-3 font-medium text-stone-600">到期日期</th>
                <th className="text-right px-3 py-3 font-medium text-stone-600 hidden sm:table-cell">金额</th>
                <th className="text-left px-3 py-3 font-medium text-stone-600 hidden md:table-cell">经办人</th>
                <th className="text-right px-3 py-3 font-medium text-stone-600">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {loading ? (
                <tr><td colSpan={8} className="px-4 py-12 text-center text-stone-400">加载中…</td></tr>
              ) : records.length === 0 ? (
                <tr><td colSpan={8} className="px-4 py-12 text-center text-stone-400">暂无记录</td></tr>
              ) : records.map(r => {
                const st = expiryStatus(r.expiry_date);
                return (
                  <tr key={r.id} className="hover:bg-stone-50">
                    <td className="px-3 py-3 text-stone-600 text-xs whitespace-nowrap">{r.contract_number || '-'}</td>
                    <td className="px-3 py-3 font-medium text-stone-800 whitespace-nowrap">{r.contract_name}</td>
                    <td className="px-3 py-3 text-stone-600 hidden md:table-cell">{r.counterparty || '-'}</td>
                    <td className="px-3 py-3 text-stone-600 hidden lg:table-cell whitespace-nowrap">{r.sign_date || '-'}</td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <span className={st === 'expired' ? 'text-red-600 font-medium' : st === 'expiring' ? 'text-amber-600 font-medium' : 'text-stone-600'}>
                        {r.expiry_date || '-'}
                      </span>
                      {st === 'expired' && <span className="ml-1 text-xs text-red-500">已过期</span>}
                      {st === 'expiring' && <span className="ml-1 text-xs text-amber-600">即将到期</span>}
                    </td>
                    <td className="px-3 py-3 text-stone-600 text-right hidden sm:table-cell">{fmt(r.amount)}</td>
                    <td className="px-3 py-3 text-stone-600 hidden md:table-cell">{r.handler || '-'}</td>
                    <td className="px-3 py-3 text-right whitespace-nowrap">
                      <div className="flex gap-1 justify-end">
                        <button onClick={() => openEdit(r)} className="text-xs px-2 py-1 rounded bg-amber-50 text-amber-700 hover:bg-amber-100">编辑</button>
                        {isAdmin && <button onClick={() => handleDelete(r.id)} className="text-xs px-2 py-1 rounded bg-red-50 text-red-700 hover:bg-red-100">删除</button>}
                      </div>
                    </td>
                  </tr>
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
