// 公账借款：三级级联还款 + 余额对账 隔离测试
// 运行：npx --yes tsx scripts/test-cascade.ts
// 使用独立临时 SQLite 库，不触碰 data/wenwu.db。
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

let passed = 0;
let failed = 0;

function check(name: string, cond: boolean, detail?: string) {
  if (cond) {
    passed++;
    console.log(`  PASS  ${name}`);
  } else {
    failed++;
    console.log(`  FAIL  ${name}${detail ? '  -> ' + detail : ''}`);
  }
}

const fmt = (n: number) => `¥${n.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}`;

async function main() {
  const tmpDir = mkdtempSync(path.join(tmpdir(), 'wenwu-cascade-test-'));
  process.env.WENWU_DB_PATH = path.join(tmpDir, 'test.db');
  const loans = await import('../src/db/loans');

  console.log(`临时库：${process.env.WENWU_DB_PATH}\n`);

  // 1. 建链：所里→队对公 100000，队对公→项目负责人 100000，项目负责人→财务负责人 20000
  const a = loans.createLoanRequest({ borrower: '队里对公账户', amount: 100000, purpose: 'test-A' })!;
  const b = loans.createLoanRequest({ borrower: '项目负责人公账', amount: 100000, purpose: 'test-B' })!;
  const c = loans.createLoanRequest({ borrower: '财务负责人公账', amount: 20000, purpose: 'test-C' })!;

  // 2. 双审通过（项目负责人 + 财务负责人 均通过才「已放款」）
  for (const l of [a, b, c]) {
    loans.projectApprove(l.id, '项目负责人');
    loans.financeApprove(l.id, '财务负责人');
  }

  const bal = (account: string) => loans.getLoanSummary().find(s => s.account === account)!;

  console.log('—— 初始余额（全放款，未还款）——');
  check('项目负责人余额 80000', bal('项目负责人公账').balance === 80000, fmt(bal('项目负责人公账').balance));
  check('财务负责人余额 20000', bal('财务负责人公账').balance === 20000, fmt(bal('财务负责人公账').balance));
  check('队对公余额 0', bal('队里对公账户').balance === 0, fmt(bal('队里对公账户').balance));
  check('所里余额 -100000', bal('所里').balance === -100000, fmt(bal('所里').balance));

  console.log('\n—— 阶段1：财务负责人还 20000（等额三级级联）——');
  loans.addRepayment(c.id, { amount: 20000, handler: '测试' });

  let cc = loans.getLoanRequestById(c.id)!;
  let bb = loans.getLoanRequestById(b.id)!;
  let aa = loans.getLoanRequestById(a.id)!;
  check('财务负责人已还清', cc.status === '已还清', cc.status);
  check('财务负责人 1 条还款、非级联', cc.repayments.length === 1 && cc.repayments[0].cascade === 0);
  check('项目负责人 1 条级联还款 20000', bb.repayments.length === 1 && bb.repayments[0].cascade === 1 && bb.repayments[0].amount === 20000);
  check('队对公 1 条级联还款 20000', aa.repayments.length === 1 && aa.repayments[0].cascade === 1 && aa.repayments[0].amount === 20000);
  check('级联还款 remarks=级联转还', bb.repayments[0].remarks === '级联转还', bb.repayments[0].remarks);
  check('项目负责人余额仍 80000', bal('项目负责人公账').balance === 80000, fmt(bal('项目负责人公账').balance));
  check('财务负责人余额归 0', bal('财务负责人公账').balance === 0, fmt(bal('财务负责人公账').balance));

  console.log('\n—— 阶段2：队对公主动还所里 50000（顶层无级联）——');
  loans.addRepayment(a.id, { amount: 50000, handler: '测试' });
  aa = loans.getLoanRequestById(a.id)!;
  check('队对公未还 30000', aa.amount - aa.repaid_amount === 30000, String(aa.amount - aa.repaid_amount));

  console.log('\n—— 阶段3：项目负责人还 80000（截断：队对公仅欠所里 30000）——');
  loans.addRepayment(b.id, { amount: 80000, handler: '测试' });
  bb = loans.getLoanRequestById(b.id)!;
  aa = loans.getLoanRequestById(a.id)!;
  check('项目负责人已还清且不超额', bb.status === '已还清' && bb.repaid_amount === bb.amount, `repaid=${bb.repaid_amount}`);
  check('队对公不超额（repaid == amount）', aa.repaid_amount === aa.amount, `repaid=${aa.repaid_amount}`);
  const lastCascade = [...aa.repayments].reverse().find(r => r.cascade === 1)!;
  check('队对公最后一笔级联截断为 30000', lastCascade.amount === 30000, fmt(lastCascade.amount));

  console.log(`\n结果：${passed} 通过，${failed} 失败`);

  try {
    rmSync(tmpDir, { recursive: true, force: true });
    console.log(`已清理临时库 ${tmpDir}`);
  } catch {}
  process.exit(failed === 0 ? 0 : 1);
}

main();
