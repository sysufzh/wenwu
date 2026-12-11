'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';

interface Tool {
  id: number;
  tool_name: string;
  category: string;
  unit: string;
  quantity: number;
  warehouse_location: string;
  status: string;
}

export default function ToolCheckoutPage() {
  const router = useRouter();
  const [tools, setTools] = useState<Tool[]>([]);
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [checkoutPerson, setCheckoutPerson] = useState('');
  const [checkoutPurpose, setCheckoutPurpose] = useState('');
  const [destination, setDestination] = useState('');
  const [checkoutTime, setCheckoutTime] = useState('');
  const [checkoutQuantity, setCheckoutQuantity] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  const fetchInStock = useCallback(async () => {
    const params = new URLSearchParams({ status: '在存放地', limit: '100' });
    if (search) params.set('search', search);
    const res = await fetch(`/api/tools?${params}`);
    const data = await res.json();
    setTools(data.data || []);
  }, [search]);

  useEffect(() => { fetchInStock(); }, [fetchInStock]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId) { alert('请选择一件工具'); return; }
    if (!checkoutPerson.trim()) { alert('经办人不能为空'); return; }
    if (!destination.trim()) { alert('取出后存放地不能为空'); return; }
    const selectedTool = tools.find(t => t.id === selectedId);
    if (selectedTool && checkoutQuantity > selectedTool.quantity) { alert(`库存不足，当前可用数量为 ${selectedTool.quantity}${selectedTool.unit || '件'}`); return; }
    setSubmitting(true);
    const res = await fetch(`/api/tools/${selectedId}/checkout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        checkout_person: checkoutPerson,
        purpose: checkoutPurpose,
        destination,
        checkout_time: checkoutTime || undefined,
        checkout_quantity: checkoutQuantity,
      }),
    });
    if (res.ok) {
      setSuccess(true);
      setSelectedId(null);
      setCheckoutPerson('');
      setCheckoutPurpose('');
      setDestination('');
      setCheckoutTime('');
      setCheckoutQuantity(1);
      fetchInStock();
      setTimeout(() => setSuccess(false), 3000);
    } else {
      const data = await res.json();
      alert(data.error || '取出失败');
    }
    setSubmitting(false);
  };

  return (
    <div className="max-w-xl mx-auto space-y-4">
      <h2 className="text-2xl font-bold text-stone-800">工具取出登记</h2>

      {success && (
        <div className="bg-green-50 border border-green-200 rounded-lg px-4 py-3 text-green-800 text-sm">取出登记成功</div>
      )}

      <form onSubmit={handleSubmit} className="bg-white rounded-xl shadow-sm border border-stone-200 p-6 space-y-4">
        <div>
          <label className="block text-sm font-medium text-stone-700 mb-1">选择工具 <span className="text-red-500">*</span></label>
          <input type="text" placeholder="搜索工具名称以筛选…" value={search} onChange={e => setSearch(e.target.value)}
            className="w-full px-3 py-2 border border-stone-300 rounded-lg text-sm mb-2 focus:outline-none focus:ring-2 focus:ring-amber-500" />
          <div className="border border-stone-200 rounded-lg max-h-48 overflow-y-auto">
            {tools.length === 0 ? (
              <div className="px-4 py-6 text-center text-stone-400 text-sm">暂无可取出的工具</div>
            ) : (
              tools.map(tool => (
                <label key={tool.id} className={`flex items-center gap-3 px-3 py-2.5 cursor-pointer hover:bg-stone-50 text-sm border-b border-stone-100 last:border-0 ${selectedId === tool.id ? 'bg-amber-50' : ''}`}>
                  <input type="radio" name="tool" checked={selectedId === tool.id} onChange={() => setSelectedId(tool.id)} className="accent-amber-700" />
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-stone-800 truncate">{tool.tool_name}</div>
                    <div className="text-xs text-stone-500">{tool.category && `${tool.category} · `}数量 {tool.quantity}{tool.unit || '件'} {tool.warehouse_location && `· ${tool.warehouse_location}`}</div>
                  </div>
                </label>
              ))
            )}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-stone-700 mb-1">经办人 <span className="text-red-500">*</span></label>
          <input required value={checkoutPerson} onChange={e => setCheckoutPerson(e.target.value)}
            className="w-full px-3 py-2 border border-stone-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500" placeholder="取出经办人姓名" />
        </div>

        <div>
          <label className="block text-sm font-medium text-stone-700 mb-1">取出后存放地 <span className="text-red-500">*</span></label>
          <input required value={destination} onChange={e => setDestination(e.target.value)}
            className="w-full px-3 py-2 border border-stone-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500" placeholder="如工地、办公室、车辆等" />
        </div>

        <div>
          <label className="block text-sm font-medium text-stone-700 mb-1">取出用途</label>
          <input value={checkoutPurpose} onChange={e => setCheckoutPurpose(e.target.value)}
            className="w-full px-3 py-2 border border-stone-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500" placeholder="如田野调查、测绘、维修等" />
        </div>

        <div>
          <label className="block text-sm font-medium text-stone-700 mb-1">取出数量 <span className="text-red-500">*</span></label>
          <input required type="number" min="1" value={checkoutQuantity} onChange={e => setCheckoutQuantity(parseInt(e.target.value) || 0)}
            className="w-full px-3 py-2 border border-stone-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500" />
          {selectedId && (() => {
            const t = tools.find(t => t.id === selectedId);
            return t ? <div className="text-xs text-stone-400 mt-1">当前库存 {t.quantity}{t.unit || '件'}</div> : null;
          })()}
        </div>

        <div>
          <label className="block text-sm font-medium text-stone-700 mb-1">取出时间</label>
          <input type="datetime-local" value={checkoutTime} onChange={e => setCheckoutTime(e.target.value)}
            className="w-full px-3 py-2 border border-stone-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500" />
          <div className="text-xs text-stone-400 mt-1">留空则使用当前时间</div>
        </div>

        <button type="submit" disabled={submitting || !selectedId}
          className="w-full bg-amber-700 text-white px-4 py-2.5 rounded-lg text-sm font-medium hover:bg-amber-800 disabled:opacity-50 transition-colors">
          {submitting ? '处理中…' : '确认取出'}
        </button>
      </form>
    </div>
  );
}
