'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { canAccessAllSubsystems } from '@/lib/access';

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

export default function HomePage() {
  const [role, setRole] = useState('');
  const [username, setUsername] = useState('');
  const [backupMsg, setBackupMsg] = useState('');
  const [reminders, setReminders] = useState<{ expiring: Contract[]; expired: Contract[] } | null>(null);
  const [selectedExpiredIds, setSelectedExpiredIds] = useState<number[]>([]);
  const [acknowledging, setAcknowledging] = useState(false);

  useEffect(() => {
    fetch('/api/auth/me').then(r => r.json()).then(data => {
      setRole(data.role || '');
      setUsername(data.username || '');
      if (canAccessAllSubsystems(data.role || '', data.username || '')) {
        fetch('/api/contracts/reminders').then(r => r.json()).then(d => {
          setReminders({ expiring: d.expiring || [], expired: d.expired || [] });
        }).catch(() => setReminders({ expiring: [], expired: [] }));
      }
    });
  }, []);

  const isAdmin = role === 'admin';
  const canSeeAll = canAccessAllSubsystems(role, username);

  const handleBackup = async () => {
    setBackupMsg('');
    const res = await fetch('/api/backup', { method: 'POST' });
    const data = await res.json();
    if (res.ok) {
      setBackupMsg(`备份成功: ${data.file}`);
    } else {
      setBackupMsg(`备份失败: ${data.error}`);
    }
    setTimeout(() => setBackupMsg(''), 4000);
  };

  const toggleExpired = (id: number) => {
    setSelectedExpiredIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const handleAcknowledgeExpired = async () => {
    if (selectedExpiredIds.length === 0) return;
    setAcknowledging(true);
    const res = await fetch('/api/contracts/acknowledge-expired', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: selectedExpiredIds }),
    });
    if (res.ok) {
      setSelectedExpiredIds([]);
      fetch('/api/contracts/reminders').then(r => r.json()).then(d => {
        setReminders({ expiring: d.expiring || [], expired: d.expired || [] });
      }).catch(() => {});
    } else {
      const data = await res.json();
      alert(data.error || '确认失败');
    }
    setAcknowledging(false);
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-stone-100 px-4 py-12">
      <div className="w-full max-w-md mx-auto">
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-2xl font-bold text-stone-800 tracking-wide">中国社会科学院考古研究所</h1>
          <h2 className="text-xl text-stone-700 mt-1">东南工作队队务管理系统</h2>
        </div>

        {/* Backup message */}
        {backupMsg && (
          <div className={`text-sm px-4 py-2 rounded-lg mb-6 text-center ${backupMsg.includes('成功') ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
            {backupMsg}
          </div>
        )}

        {/* Contract expiry reminders */}
        {canSeeAll && reminders && (reminders.expired.length > 0 || reminders.expiring.length > 0) && (
          <div className="bg-white rounded-xl shadow-sm border border-red-200 p-5 mb-6 text-left">
            <div className="text-sm font-bold text-stone-800 mb-3">📄 合同到期提醒</div>
            {reminders.expiring.length > 0 && (
              <div className={reminders.expired.length > 0 ? 'mb-3' : ''}>
                <div className="text-xs font-medium text-amber-600 mb-1">15 天内到期（{reminders.expiring.length}）</div>
                {reminders.expiring.map(c => (
                  <div key={c.id} className="flex justify-between items-center py-1 border-b border-stone-50 last:border-0">
                    <span className="text-sm text-amber-700 truncate">{c.contract_name}{c.counterparty ? ` · ${c.counterparty}` : ''}</span>
                    <span className="text-xs text-amber-600 ml-2 whitespace-nowrap">{c.expiry_date}</span>
                  </div>
                ))}
              </div>
            )}
            {reminders.expired.length > 0 && (
              <div>
                <div className="text-xs font-medium text-red-600 mb-1">已过期（{reminders.expired.length}）</div>
                {reminders.expired.map(c => (
                  <label key={c.id} className="flex items-center gap-2 py-1 border-b border-stone-50 last:border-0 cursor-pointer">
                    {isAdmin && (
                      <input type="checkbox" checked={selectedExpiredIds.includes(c.id)} onChange={() => toggleExpired(c.id)} className="accent-red-600" />
                    )}
                    <span className="text-sm text-red-700 truncate flex-1">{c.contract_name}{c.counterparty ? ` · ${c.counterparty}` : ''}</span>
                    <span className="text-xs text-red-500 ml-2 whitespace-nowrap">{c.expiry_date}</span>
                  </label>
                ))}
                {isAdmin && (
                  <div className="mt-2 pt-2 border-t border-stone-100">
                    <button onClick={handleAcknowledgeExpired} disabled={selectedExpiredIds.length === 0 || acknowledging}
                      className="text-xs px-3 py-1.5 rounded-lg bg-red-600 text-white hover:bg-red-700 disabled:opacity-50">
                      {acknowledging ? '处理中…' : `标记为已知悉（${selectedExpiredIds.length}）`}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Entry cards */}
        <div className="space-y-4">
          {canSeeAll && (<>
          <Link
            href="/relics"
            className="flex items-center gap-5 bg-white rounded-xl shadow-sm border border-stone-200 p-6 hover:border-amber-400 hover:shadow-md transition-all"
          >
            <div className="text-4xl">📦</div>
            <div>
              <div className="text-lg font-bold text-stone-800">出土文物登记</div>
              <div className="text-sm text-stone-500 mt-0.5">文物登记、出入管理、记录查询</div>
            </div>
          </Link>

          <Link
            href="/tools"
            className="flex items-center gap-5 bg-white rounded-xl shadow-sm border border-stone-200 p-6 hover:border-amber-400 hover:shadow-md transition-all"
          >
            <div className="text-4xl">🔧</div>
            <div>
              <div className="text-lg font-bold text-stone-800">工具管理系统</div>
              <div className="text-sm text-stone-500 mt-0.5">仓库工具登记、借用归还管理</div>
            </div>
          </Link>

          <Link
            href="/accounting"
            className="flex items-center gap-5 bg-white rounded-xl shadow-sm border border-stone-200 p-6 hover:border-amber-400 hover:shadow-md transition-all"
          >
            <div className="text-4xl">💰</div>
            <div>
              <div className="text-lg font-bold text-stone-800">记账系统</div>
              <div className="text-sm text-stone-500 mt-0.5">收入支出记录、分类统计</div>
            </div>
          </Link>

          <Link
            href="/vehicles"
            className="flex items-center gap-5 bg-white rounded-xl shadow-sm border border-stone-200 p-6 hover:border-amber-400 hover:shadow-md transition-all"
          >
            <div className="text-4xl">🚗</div>
            <div>
              <div className="text-lg font-bold text-stone-800">田野用车使用登记</div>
              <div className="text-sm text-stone-500 mt-0.5">车辆使用时间、车牌、使用人、事项</div>
            </div>
          </Link>

          <Link
            href="/assets"
            className="flex items-center gap-5 bg-white rounded-xl shadow-sm border border-stone-200 p-6 hover:border-amber-400 hover:shadow-md transition-all"
          >
            <div className="text-4xl">🏢</div>
            <div>
              <div className="text-lg font-bold text-stone-800">固定资产登记</div>
              <div className="text-sm text-stone-500 mt-0.5">资产编号、名称、原值、使用人、存放地点</div>
            </div>
          </Link>

          <Link
            href="/seals"
            className="flex items-center gap-5 bg-white rounded-xl shadow-sm border border-stone-200 p-6 hover:border-amber-400 hover:shadow-md transition-all"
          >
            <div className="text-4xl">🪪</div>
            <div>
              <div className="text-lg font-bold text-stone-800">公章使用登记</div>
              <div className="text-sm text-stone-500 mt-0.5">用章日期、事项、数量、盖章人</div>
            </div>
          </Link>

          <Link
            href="/contracts"
            className="flex items-center gap-5 bg-white rounded-xl shadow-sm border border-stone-200 p-6 hover:border-amber-400 hover:shadow-md transition-all"
          >
            <div className="text-4xl">📄</div>
            <div>
              <div className="text-lg font-bold text-stone-800">合同台账</div>
              <div className="text-sm text-stone-500 mt-0.5">合同登记、有效期管理、到期提醒</div>
            </div>
          </Link>
          </>)}

          <Link
            href="/diary"
            className="flex items-center gap-5 bg-white rounded-xl shadow-sm border border-stone-200 p-6 hover:border-amber-400 hover:shadow-md transition-all"
          >
            <div className="text-4xl">📓</div>
            <div>
              <div className="text-lg font-bold text-stone-800">考古日记生成</div>
              <div className="text-sm text-stone-500 mt-0.5">填写探方发掘信息，自动生成标准格式日记</div>
            </div>
          </Link>

          <Link
            href="/excavation"
            className="flex items-center gap-5 bg-white rounded-xl shadow-sm border border-stone-200 p-6 hover:border-amber-400 hover:shadow-md transition-all"
          >
            <div className="text-4xl">🏺</div>
            <div>
              <div className="text-lg font-bold text-stone-800">田野考古发掘系统</div>
              <div className="text-sm text-stone-500 mt-0.5">牛头山遗址遗迹发掘资料录入，生成发掘记录及登记表 Word</div>
            </div>
          </Link>

          <Link
            href="/numbering"
            className="flex items-center gap-5 bg-white rounded-xl shadow-sm border border-stone-200 p-6 hover:border-amber-400 hover:shadow-md transition-all"
          >
            <div className="text-4xl">🔢</div>
            <div>
              <div className="text-lg font-bold text-stone-800">田野考古给号系统</div>
              <div className="text-sm text-stone-500 mt-0.5">遗迹编号申请、审批与流水号分配</div>
            </div>
          </Link>
        </div>

        {/* Admin backup button */}
        {isAdmin && (
          <div className="mt-8 text-center">
            <button
              onClick={handleBackup}
              className="text-xs px-4 py-2 rounded-lg border border-stone-300 text-stone-500 hover:bg-stone-100 transition-colors"
            >
              备份数据库
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
