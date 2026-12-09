import { getDb } from './index';

export interface Transaction {
  id: number;
  transaction_date: string;
  type: '收入' | '支出';
  category: string;
  amount: number;
  description: string;
  payment_method: string;
  handler: string;
  remarks: string;
  ledger_type: '生活' | '工作';
  funding_source: string;
  reimbursement_status: string;
  loan_id: number | null;
  created_at: string;
  updated_at: string;
}

export interface TransactionCreateInput {
  transaction_date: string;
  type: '收入' | '支出';
  category?: string;
  amount: number;
  description?: string;
  payment_method?: string;
  handler?: string;
  remarks?: string;
  ledger_type?: '生活' | '工作';
  funding_source?: string;
  reimbursement_status?: string;
  loan_id?: number | null;
}

export interface TransactionUpdateInput extends Partial<TransactionCreateInput> {}

export interface TransactionListParams {
  search?: string;
  type?: '收入' | '支出' | '';
  category?: string;
  fundingSource?: string;
  ledgerType?: '生活' | '工作' | '';
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  limit?: number;
  sortField?: string;
  sortOrder?: 'asc' | 'desc';
}

function buildTransactionFilter(params: TransactionListParams) {
  const { search, type, category, fundingSource, ledgerType, dateFrom, dateTo } = params;
  let whereClause = 'WHERE 1=1';
  const conditions: Record<string, string | number> = {};

  if (search) {
    whereClause += ' AND (description LIKE @search OR handler LIKE @search OR category LIKE @search OR remarks LIKE @search OR funding_source LIKE @search)';
    conditions['search'] = `%${search}%`;
  }

  if (type) {
    whereClause += ' AND type = @type';
    conditions['type'] = type;
  }

  if (category) {
    whereClause += ' AND category = @category';
    conditions['category'] = category;
  }

  if (fundingSource) {
    whereClause += ' AND funding_source = @fundingSource';
    conditions['fundingSource'] = fundingSource;
  }

  if (ledgerType) {
    whereClause += ' AND ledger_type = @ledgerType';
    conditions['ledgerType'] = ledgerType;
  }

  if (dateFrom) {
    whereClause += ' AND transaction_date >= @dateFrom';
    conditions['dateFrom'] = dateFrom;
  }

  if (dateTo) {
    whereClause += ' AND transaction_date <= @dateTo';
    conditions['dateTo'] = dateTo;
  }

  return { whereClause, conditions };
}

export function getTransactions(params: TransactionListParams = {}) {
  const db = getDb();
  const { page = 1, limit = 20, sortField, sortOrder } = params;

  const { whereClause, conditions } = buildTransactionFilter(params);

  const countRow = db.prepare(`SELECT COUNT(*) as total FROM transactions ${whereClause}`).get(conditions) as { total: number };

  const offset = (page - 1) * limit;
  conditions['limit'] = limit;
  conditions['offset'] = offset;

  const allowedSortFields = ['transaction_date', 'type', 'category', 'amount', 'funding_source', 'reimbursement_status'];
  const field = sortField && allowedSortFields.includes(sortField) ? sortField : 'transaction_date';
  const order = sortOrder === 'asc' ? 'ASC' : 'DESC';
  const orderBy = field === 'transaction_date' ? `t.${field} ${order}, t.updated_at DESC` : `t.${field} ${order}, t.transaction_date DESC`;

  const rows = db.prepare(
    `SELECT t.*, lr.borrower AS loan_borrower FROM transactions t LEFT JOIN loan_requests lr ON lr.id = t.loan_id ${whereClause} ORDER BY ${orderBy} LIMIT @limit OFFSET @offset`
  ).all(conditions) as (Transaction & { loan_borrower: string | null })[];

  return {
    data: rows,
    total: countRow.total,
    page,
    limit,
    totalPages: Math.ceil(countRow.total / limit),
  };
}

export function getTransactionsForExport(params: TransactionListParams = {}) {
  const db = getDb();
  const { whereClause, conditions } = buildTransactionFilter(params);
  return db.prepare(
    `SELECT * FROM transactions ${whereClause} ORDER BY transaction_date ASC, id ASC`
  ).all(conditions) as Transaction[];
}

export function getTransactionById(id: number): Transaction | undefined {
  const db = getDb();
  return db.prepare('SELECT * FROM transactions WHERE id = ?').get(id) as Transaction | undefined;
}

export function createTransaction(input: TransactionCreateInput): Transaction {
  const db = getDb();
  const now = new Date().toISOString();
  const stmt = db.prepare(
    `INSERT INTO transactions (transaction_date, type, category, amount, description, payment_method, handler, remarks, ledger_type, funding_source, reimbursement_status, loan_id, created_at, updated_at)
     VALUES (@transaction_date, @type, @category, @amount, @description, @payment_method, @handler, @remarks, @ledger_type, @funding_source, @reimbursement_status, @loan_id, @created_at, @updated_at)`
  );
  const result = stmt.run({
    transaction_date: input.transaction_date || '',
    type: input.type,
    category: input.category || '',
    amount: input.amount,
    description: input.description || '',
    payment_method: input.payment_method || '',
    handler: input.handler || '',
    remarks: input.remarks || '',
    ledger_type: input.ledger_type || '工作',
    funding_source: input.funding_source || '',
    reimbursement_status: input.reimbursement_status || '未报销',
    loan_id: input.loan_id ?? null,
    created_at: now,
    updated_at: now,
  });
  return getTransactionById(result.lastInsertRowid as number)!;
}

export function updateTransaction(id: number, input: TransactionUpdateInput): Transaction | undefined {
  const db = getDb();
  const existing = getTransactionById(id);
  if (!existing) return undefined;

  const now = new Date().toISOString();
  const stmt = db.prepare(
    `UPDATE transactions SET
      transaction_date = @transaction_date,
      type = @type,
      category = @category,
      amount = @amount,
      description = @description,
      payment_method = @payment_method,
      handler = @handler,
      remarks = @remarks,
      ledger_type = @ledger_type,
      funding_source = @funding_source,
      reimbursement_status = @reimbursement_status,
      loan_id = @loan_id,
      updated_at = @updated_at
    WHERE id = @id`
  );
  stmt.run({
    id,
    transaction_date: input.transaction_date ?? existing.transaction_date,
    type: input.type ?? existing.type,
    category: input.category ?? existing.category,
    amount: input.amount ?? existing.amount,
    description: input.description ?? existing.description,
    payment_method: input.payment_method ?? existing.payment_method,
    handler: input.handler ?? existing.handler,
    remarks: input.remarks ?? existing.remarks,
    ledger_type: input.ledger_type ?? existing.ledger_type,
    funding_source: input.funding_source ?? existing.funding_source,
    reimbursement_status: input.reimbursement_status ?? existing.reimbursement_status,
    loan_id: input.loan_id !== undefined ? input.loan_id : existing.loan_id,
    updated_at: now,
  });
  return getTransactionById(id);
}

export function deleteTransaction(id: number): boolean {
  const db = getDb();
  const result = db.prepare('DELETE FROM transactions WHERE id = ?').run(id);
  return result.changes > 0;
}

export function getTransactionStats(ledgerType?: '生活' | '工作', dateFrom?: string, dateTo?: string) {
  const db = getDb();

  let typeFilter = '';
  const conditions: Record<string, string> = {};

  if (ledgerType) {
    typeFilter += ' AND ledger_type = @ledgerType';
    conditions['ledgerType'] = ledgerType;
  }
  if (dateFrom) {
    typeFilter += ' AND transaction_date >= @dateFrom';
    conditions['dateFrom'] = dateFrom;
  }
  if (dateTo) {
    typeFilter += ' AND transaction_date <= @dateTo';
    conditions['dateTo'] = dateTo;
  }

  const totalIncome = db.prepare(`SELECT COALESCE(SUM(amount), 0) as total FROM transactions WHERE type = '收入'${typeFilter}`).get(conditions) as { total: number };
  const totalExpense = db.prepare(`SELECT COALESCE(SUM(amount), 0) as total FROM transactions WHERE type = '支出'${typeFilter}`).get(conditions) as { total: number };

  const categoryBreakdown = db.prepare(
    `SELECT category, type, COALESCE(SUM(amount), 0) as total FROM transactions WHERE 1=1${typeFilter} GROUP BY type, category ORDER BY type, total DESC`
  ).all(conditions) as { category: string; type: string; total: number }[];

  const fundingSourceBreakdown = db.prepare(
    `SELECT funding_source, type, category, COALESCE(SUM(amount), 0) as total
     FROM transactions WHERE funding_source != ''${typeFilter}
     GROUP BY funding_source, type, category
     ORDER BY funding_source, type, total DESC`
  ).all(conditions) as { funding_source: string; type: string; category: string; total: number }[];

  // Group into nested structure
  const sourceMap = new Map<string, { totalIncome: number; totalExpense: number; categories: { category: string; type: string; total: number }[] }>();
  for (const row of fundingSourceBreakdown) {
    if (!sourceMap.has(row.funding_source)) {
      sourceMap.set(row.funding_source, { totalIncome: 0, totalExpense: 0, categories: [] });
    }
    const entry = sourceMap.get(row.funding_source)!;
    entry.categories.push({ category: row.category, type: row.type, total: row.total });
    if (row.type === '收入') entry.totalIncome += row.total;
    else entry.totalExpense += row.total;
  }

  const byFundingSource = Array.from(sourceMap.entries()).map(([source, data]) => ({
    funding_source: source,
    totalIncome: data.totalIncome,
    totalExpense: data.totalExpense,
    categories: data.categories.sort((a, b) => b.total - a.total),
  }));

  return {
    totalIncome: totalIncome.total,
    totalExpense: totalExpense.total,
    balance: totalIncome.total - totalExpense.total,
    categoryBreakdown,
    byFundingSource,
  };
}

export function getCategories(): { id: number; name: string; type: string; sort_order: number }[] {
  const db = getDb();
  return db.prepare('SELECT * FROM transaction_categories ORDER BY type, sort_order, id').all() as any[];
}

export function getDistinctFieldValues(ledgerType?: '生活' | '工作') {
  const db = getDb();
  let filter = 'WHERE 1=1';
  const params: Record<string, string> = {};
  if (ledgerType) {
    filter += ' AND ledger_type = @ledgerType';
    params['ledgerType'] = ledgerType;
  }

  const fundingSources = db.prepare(
    `SELECT DISTINCT funding_source FROM transactions ${filter} AND funding_source != '' ORDER BY funding_source`
  ).all(params) as { funding_source: string }[];

  const handlers = db.prepare(
    `SELECT DISTINCT handler FROM transactions ${filter} AND handler != '' ORDER BY handler`
  ).all(params) as { handler: string }[];

  const categories = db.prepare(
    `SELECT DISTINCT category FROM transactions ${filter} AND category != '' ORDER BY category`
  ).all(params) as { category: string }[];

  const last = db.prepare(
    `SELECT funding_source, handler FROM transactions ${filter} ORDER BY id DESC LIMIT 1`
  ).get(params) as { funding_source: string; handler: string } | undefined;

  return {
    fundingSources: fundingSources.map(r => r.funding_source),
    handlers: handlers.map(r => r.handler),
    categories: categories.map(r => r.category),
    lastFundingSource: last?.funding_source || '',
    lastHandler: last?.handler || '',
  };
}

export function seedTransactionCategories() {
  const db = getDb();
  const count = db.prepare('SELECT COUNT(*) as c FROM transaction_categories').get() as { c: number };
  if (count.c > 0) return;

  const categories = [
    // 工作支出
    { name: '办公费', type: '支出', sort_order: 1 },
    { name: '设备购置', type: '支出', sort_order: 2 },
    { name: '耗材费', type: '支出', sort_order: 3 },
    { name: '差旅费', type: '支出', sort_order: 4 },
    { name: '劳务费', type: '支出', sort_order: 5 },
    { name: '维修费', type: '支出', sort_order: 6 },
    { name: '运输费', type: '支出', sort_order: 7 },
    { name: '其他支出', type: '支出', sort_order: 8 },
    // 工作收入
    { name: '项目经费', type: '收入', sort_order: 1 },
    { name: '所拨经费', type: '收入', sort_order: 2 },
    { name: '其他收入', type: '收入', sort_order: 3 },
  ];

  const stmt = db.prepare('INSERT INTO transaction_categories (name, type, sort_order) VALUES (@name, @type, @sort_order)');
  for (const c of categories) {
    stmt.run(c);
  }
}
