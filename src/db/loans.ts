import { getDb } from './index';

// 三级账户 + 顶层「所里」。借贷链条固定，借款方唯一确定出借方。
export const LOAN_ACCOUNTS = ['所里', '队里对公账户', '项目负责人公账', '财务负责人公账'] as const;

export const LOAN_FLOWS = [
  { lender: '所里', borrower: '队里对公账户' },
  { lender: '队里对公账户', borrower: '项目负责人公账' },
  { lender: '项目负责人公账', borrower: '财务负责人公账' },
] as const;

export function getLenderForBorrower(borrower: string): string {
  const flow = LOAN_FLOWS.find(f => f.borrower === borrower);
  return flow?.lender || '';
}

export type LoanStatus = '待审批' | '已驳回' | '已放款' | '已还清';

export interface LoanRequest {
  id: number;
  lender: string;
  borrower: string;
  amount: number;
  purpose: string;
  apply_date: string;
  applicant: string;
  status: LoanStatus;
  project_lead_name: string;
  project_lead_decision: '' | '通过' | '驳回';
  project_lead_date: string;
  finance_lead_name: string;
  finance_lead_decision: '' | '通过' | '驳回';
  finance_lead_date: string;
  reject_reason: string;
  created_at: string;
  updated_at: string;
  repaid_amount: number;
}

export interface LoanRepayment {
  id: number;
  loan_id: number;
  amount: number;
  repay_date: string;
  handler: string;
  remarks: string;
  transaction_id: number | null;
  cascade: number;
  created_at: string;
}

export interface LoanCreateInput {
  borrower: string;
  amount: number;
  purpose?: string;
  apply_date?: string;
  applicant?: string;
}

export interface LoanListParams {
  search?: string;
  status?: string;
  lender?: string;
  borrower?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  limit?: number;
}

function attachRepaidAmount(rows: any[]): LoanRequest[] {
  const db = getDb();
  const sums = db.prepare(
    `SELECT loan_id, COALESCE(SUM(amount), 0) as total FROM loan_repayments GROUP BY loan_id`
  ).all() as { loan_id: number; total: number }[];
  const map = new Map(sums.map(s => [s.loan_id, s.total]));
  return rows.map(r => ({ ...r, repaid_amount: map.get(r.id) || 0 }));
}

export function getLoanRequests(params: LoanListParams = {}) {
  const db = getDb();
  const { search, status, lender, borrower, dateFrom, dateTo, page = 1, limit = 20 } = params;

  let where = 'WHERE 1=1';
  const conditions: Record<string, string | number> = {};

  if (search) {
    where += ' AND (purpose LIKE @search OR applicant LIKE @search OR lender LIKE @search OR borrower LIKE @search)';
    conditions['search'] = `%${search}%`;
  }
  if (status) { where += ' AND status = @status'; conditions['status'] = status; }
  if (lender) { where += ' AND lender = @lender'; conditions['lender'] = lender; }
  if (borrower) { where += ' AND borrower = @borrower'; conditions['borrower'] = borrower; }
  if (dateFrom) { where += ' AND apply_date >= @dateFrom'; conditions['dateFrom'] = dateFrom; }
  if (dateTo) { where += ' AND apply_date <= @dateTo'; conditions['dateTo'] = dateTo; }

  const countRow = db.prepare(`SELECT COUNT(*) as total FROM loan_requests ${where}`).get(conditions) as { total: number };
  const offset = (page - 1) * limit;
  conditions['limit'] = limit;
  conditions['offset'] = offset;

  const rows = db.prepare(
    `SELECT * FROM loan_requests ${where} ORDER BY id DESC LIMIT @limit OFFSET @offset`
  ).all(conditions);

  return {
    data: attachRepaidAmount(rows as any[]),
    total: countRow.total,
    page,
    limit,
    totalPages: Math.ceil(countRow.total / limit),
  };
}

export function getLoanRequestById(id: number): (LoanRequest & { repayments: LoanRepayment[] }) | undefined {
  const db = getDb();
  const row = db.prepare('SELECT * FROM loan_requests WHERE id = ?').get(id) as any;
  if (!row) return undefined;
  const repayments = db.prepare('SELECT * FROM loan_repayments WHERE loan_id = ? ORDER BY id ASC').all(id) as LoanRepayment[];
  const repaid_amount = repayments.reduce((sum, r) => sum + r.amount, 0);
  return { ...row, repaid_amount, repayments };
}

export function createLoanRequest(input: LoanCreateInput): LoanRequest | undefined {
  const db = getDb();
  const lender = getLenderForBorrower(input.borrower);
  if (!lender) return undefined;

  const now = new Date().toISOString();
  const applyDate = input.apply_date || new Date().toISOString().slice(0, 10);
  const result = db.prepare(
    `INSERT INTO loan_requests (lender, borrower, amount, purpose, apply_date, applicant, status, created_at, updated_at)
     VALUES (@lender, @borrower, @amount, @purpose, @apply_date, @applicant, '待审批', @created_at, @updated_at)`
  ).run({
    lender,
    borrower: input.borrower,
    amount: input.amount,
    purpose: input.purpose || '',
    apply_date: applyDate,
    applicant: input.applicant || '',
    created_at: now,
    updated_at: now,
  });
  return getLoanRequestById(result.lastInsertRowid as number);
}

function setDecision(id: number, field: 'project_lead' | 'finance_lead', name: string, decision: '通过' | '驳回', reason?: string): LoanRequest | undefined {
  const db = getDb();
  const decide = db.transaction(() => {
    const existing = getLoanRequestById(id);
    if (!existing || existing.status !== '待审批') return undefined;

    const nameCol = `${field}_name`;
    const decisionCol = `${field}_decision`;
    const dateCol = `${field}_date`;
    const now = new Date().toISOString();
    const today = new Date().toISOString().slice(0, 10);

    // 同一个人重复审批同一单视为幂等；若已由该角色审批过则不再重复写入
    const already = existing[decisionCol as 'project_lead_decision' | 'finance_lead_decision'];
    if (already) return existing;

    db.prepare(
      `UPDATE loan_requests SET ${nameCol}=@name, ${decisionCol}=@decision, ${dateCol}=@date, updated_at=@updated_at WHERE id=@id`
    ).run({ name, decision, date: today, updated_at: now, id });

    if (decision === '驳回') {
      db.prepare(
        `UPDATE loan_requests SET status='已驳回', reject_reason=@reason, updated_at=@updated_at WHERE id=@id`
      ).run({ reason: reason || '', updated_at: now, id });
    } else {
      const updated = getLoanRequestById(id)!;
      if (updated.project_lead_decision === '通过' && updated.finance_lead_decision === '通过') {
        db.prepare(`UPDATE loan_requests SET status='已放款', updated_at=@updated_at WHERE id=@id`).run({ updated_at: now, id });
      }
    }
    return getLoanRequestById(id);
  });
  return decide();
}

export function projectApprove(id: number, name: string): LoanRequest | undefined {
  return setDecision(id, 'project_lead', name, '通过');
}
export function projectReject(id: number, name: string, reason: string): LoanRequest | undefined {
  return setDecision(id, 'project_lead', name, '驳回', reason);
}
export function financeApprove(id: number, name: string): LoanRequest | undefined {
  return setDecision(id, 'finance_lead', name, '通过');
}
export function financeReject(id: number, name: string, reason: string): LoanRequest | undefined {
  return setDecision(id, 'finance_lead', name, '驳回', reason);
}

export function addRepayment(id: number, input: { amount: number; repay_date?: string; handler?: string; remarks?: string }, transactionId?: number | null): LoanRequest | undefined {
  const db = getDb();
  const repay = db.transaction(() => {
    const existing = getLoanRequestById(id);
    if (!existing || (existing.status !== '已放款' && existing.status !== '已还清')) return undefined;

    const outstanding = existing.amount - existing.repaid_amount;
    if (input.amount > outstanding + 1e-9) return undefined;

    const now = new Date().toISOString();
    const repayDate = input.repay_date || new Date().toISOString().slice(0, 10);
    const handler = input.handler || '';
    const txId = transactionId ?? null;

    db.prepare(
      `INSERT INTO loan_repayments (loan_id, amount, repay_date, handler, remarks, transaction_id, cascade, created_at)
       VALUES (@loan_id, @amount, @repay_date, @handler, @remarks, @transaction_id, 0, @created_at)`
    ).run({
      loan_id: id,
      amount: input.amount,
      repay_date: repayDate,
      handler,
      remarks: input.remarks || '',
      transaction_id: txId,
      created_at: now,
    });

    // 级联：下级还上级后，上级立即向更上级转还同等（按未还余额截断）金额，直到顶层「所里」。
    let cascadeAmount = input.amount;
    let currentLender = existing.lender;
    while (currentLender !== '所里' && cascadeAmount > 1e-9) {
      const upstream = findOutstandingLoanForBorrower(currentLender);
      if (!upstream) break;
      const repayAmt = Math.min(cascadeAmount, upstream.outstanding);
      if (repayAmt <= 1e-9) break;
      db.prepare(
        `INSERT INTO loan_repayments (loan_id, amount, repay_date, handler, remarks, transaction_id, cascade, created_at)
         VALUES (@loan_id, @amount, @repay_date, @handler, @remarks, @transaction_id, 1, @created_at)`
      ).run({
        loan_id: upstream.id,
        amount: repayAmt,
        repay_date: repayDate,
        handler,
        remarks: '级联转还',
        transaction_id: txId,
        created_at: now,
      });
      recalcLoanStatus(upstream.id);
      cascadeAmount = repayAmt;
      currentLender = upstream.lender;
    }

    recalcLoanStatus(id);
    return getLoanRequestById(id);
  });
  return repay();
}

// 返回某账户作为借款方的最早未还借款（id 最小）。
function findOutstandingLoanForBorrower(borrower: string): { id: number; lender: string; outstanding: number } | undefined {
  const db = getDb();
  const rows = db.prepare('SELECT * FROM loan_requests WHERE borrower = ? ORDER BY id ASC').all(borrower) as any[];
  for (const r of attachRepaidAmount(rows)) {
    if (r.status !== '已放款' && r.status !== '已还清') continue;
    const outstanding = r.amount - r.repaid_amount;
    if (outstanding > 1e-9) return { id: r.id, lender: r.lender, outstanding };
  }
  return undefined;
}

function recalcLoanStatus(loanId: number) {
  const db = getDb();
  const existing = getLoanRequestById(loanId);
  if (!existing || (existing.status !== '已放款' && existing.status !== '已还清')) return;
  const next = existing.repaid_amount >= existing.amount ? '已还清' : '已放款';
  db.prepare(`UPDATE loan_requests SET status=@status, updated_at=@updated_at WHERE id=@id`)
    .run({ status: next, updated_at: new Date().toISOString(), id: loanId });
}

export function removeRepaymentByTransaction(transactionId: number): void {
  const db = getDb();
  const rows = db.prepare('SELECT loan_id FROM loan_repayments WHERE transaction_id = ?').all(transactionId) as { loan_id: number }[];
  db.prepare('DELETE FROM loan_repayments WHERE transaction_id = ?').run(transactionId);
  for (const r of rows) recalcLoanStatus(r.loan_id);
}

export function getOutstandingLoans() {
  const db = getDb();
  const rows = db.prepare('SELECT * FROM loan_requests').all() as any[];
  return attachRepaidAmount(rows)
    .filter(r => r.status === '已放款' || r.status === '已还清')
    .map(r => ({
      id: r.id,
      borrower: r.borrower,
      lender: r.lender,
      amount: r.amount,
      purpose: r.purpose,
      repaid_amount: r.repaid_amount,
      outstanding: r.amount - r.repaid_amount,
    }))
    .filter(r => r.outstanding > 0);
}

export function deleteLoanRequest(id: number): boolean {
  const db = getDb();
  const result = db.prepare('DELETE FROM loan_requests WHERE id = ?').run(id);
  return result.changes > 0;
}

export function getLoanSummary() {
  const db = getDb();
  const rows = db.prepare(
    `SELECT id, lender, borrower, amount FROM loan_requests WHERE status IN ('已放款','已还清')`
  ).all() as { id: number; lender: string; borrower: string; amount: number }[];

  const repaidMap = new Map(
    (db.prepare(
      `SELECT loan_id, COALESCE(SUM(amount), 0) as total FROM loan_repayments GROUP BY loan_id`
    ).all() as { loan_id: number; total: number }[]).map(r => [r.loan_id, r.total])
  );

  const empty = () => ({ borrowed: 0, repaid: 0, outstanding: 0, lent: 0, lent_outstanding: 0 });
  const summary = new Map<string, ReturnType<typeof empty>>();
  for (const acc of LOAN_ACCOUNTS) summary.set(acc, empty());

  for (const r of rows) {
    const repaid = repaidMap.get(r.id) || 0;
    const outstanding = r.amount - repaid;
    if (!summary.has(r.borrower)) summary.set(r.borrower, empty());
    if (!summary.has(r.lender)) summary.set(r.lender, empty());
    const b = summary.get(r.borrower)!;
    b.borrowed += r.amount;
    b.repaid += repaid;
    b.outstanding += outstanding;
    const l = summary.get(r.lender)!;
    l.lent += r.amount;
    l.lent_outstanding += outstanding;
  }

  return LOAN_ACCOUNTS.map(account => {
    const s = summary.get(account)!;
    return {
      account,
      borrowed: s.borrowed,
      repaid: s.repaid,
      outstanding: s.outstanding,
      lent: s.lent,
      lent_outstanding: s.lent_outstanding,
      balance: s.outstanding - s.lent_outstanding,
    };
  });
}
