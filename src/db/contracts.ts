import { getDb } from './index';

export interface Contract {
  id: number;
  contract_number: string;
  contract_name: string;
  counterparty: string;
  sign_date: string;
  expiry_date: string;
  amount: number;
  handler: string;
  remarks: string;
  expiry_acknowledged_at: string;
  created_at: string;
  updated_at: string;
}

export interface ContractCreateInput {
  contract_number?: string;
  contract_name: string;
  counterparty?: string;
  sign_date?: string;
  expiry_date?: string;
  amount?: number;
  handler?: string;
  remarks?: string;
}

export interface ContractListParams {
  search?: string;
  page?: number;
  limit?: number;
}

export function getContracts(params: ContractListParams = {}) {
  const db = getDb();
  const { search, page = 1, limit = 20 } = params;

  let where = 'WHERE 1=1';
  const conditions: Record<string, string | number> = {};

  if (search) {
    where += ' AND (contract_name LIKE @search OR contract_number LIKE @search OR counterparty LIKE @search OR handler LIKE @search)';
    conditions['search'] = `%${search}%`;
  }

  const countRow = db.prepare(`SELECT COUNT(*) as total FROM contracts ${where}`).get(conditions) as { total: number };
  const offset = (page - 1) * limit;
  conditions['limit'] = limit;
  conditions['offset'] = offset;

  const rows = db.prepare(
    `SELECT * FROM contracts ${where} ORDER BY expiry_date ASC, id DESC LIMIT @limit OFFSET @offset`
  ).all(conditions) as Contract[];

  return { data: rows, total: countRow.total, page, limit, totalPages: Math.ceil(countRow.total / limit) };
}

export function getContractById(id: number): Contract | undefined {
  const db = getDb();
  return db.prepare('SELECT * FROM contracts WHERE id = ?').get(id) as Contract | undefined;
}

export function createContract(input: ContractCreateInput): Contract {
  const db = getDb();
  const now = new Date().toISOString();
  const result = db.prepare(
    `INSERT INTO contracts (contract_number, contract_name, counterparty, sign_date, expiry_date, amount, handler, remarks, created_at, updated_at)
     VALUES (@contract_number, @contract_name, @counterparty, @sign_date, @expiry_date, @amount, @handler, @remarks, @created_at, @updated_at)`
  ).run({
    contract_number: input.contract_number || '',
    contract_name: input.contract_name,
    counterparty: input.counterparty || '',
    sign_date: input.sign_date || '',
    expiry_date: input.expiry_date || '',
    amount: input.amount ?? 0,
    handler: input.handler || '',
    remarks: input.remarks || '',
    created_at: now,
    updated_at: now,
  });
  return getContractById(result.lastInsertRowid as number)!;
}

export function updateContract(id: number, input: Partial<ContractCreateInput>): Contract | undefined {
  const db = getDb();
  const existing = getContractById(id);
  if (!existing) return undefined;

  const now = new Date().toISOString();
  const newExpiryDate = input.expiry_date ?? existing.expiry_date;
  const expiryChanged = newExpiryDate !== existing.expiry_date;
  db.prepare(
    `UPDATE contracts SET contract_number=@contract_number, contract_name=@contract_name, counterparty=@counterparty, sign_date=@sign_date, expiry_date=@expiry_date, amount=@amount, handler=@handler, remarks=@remarks, expiry_acknowledged_at=@expiry_acknowledged_at, updated_at=@updated_at WHERE id=@id`
  ).run({
    id,
    contract_number: input.contract_number ?? existing.contract_number,
    contract_name: input.contract_name ?? existing.contract_name,
    counterparty: input.counterparty ?? existing.counterparty,
    sign_date: input.sign_date ?? existing.sign_date,
    expiry_date: newExpiryDate,
    amount: input.amount ?? existing.amount,
    handler: input.handler ?? existing.handler,
    remarks: input.remarks ?? existing.remarks,
    expiry_acknowledged_at: expiryChanged ? '' : existing.expiry_acknowledged_at,
    updated_at: now,
  });
  return getContractById(id);
}

export function deleteContract(id: number): boolean {
  const db = getDb();
  return db.prepare('DELETE FROM contracts WHERE id = ?').run(id).changes > 0;
}

function localDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getContractReminders(): { expiring: Contract[]; expired: Contract[] } {
  const db = getDb();
  const today = new Date();
  const plus15 = new Date(today);
  plus15.setDate(today.getDate() + 15);
  const todayStr = localDateStr(today);
  const plus15Str = localDateStr(plus15);

  const expired = db.prepare(
    `SELECT * FROM contracts WHERE expiry_date != '' AND expiry_date < @today AND expiry_acknowledged_at = '' ORDER BY expiry_date ASC`
  ).all({ today: todayStr }) as Contract[];

  const expiring = db.prepare(
    `SELECT * FROM contracts WHERE expiry_date >= @today AND expiry_date <= @plus15 ORDER BY expiry_date ASC`
  ).all({ today: todayStr, plus15: plus15Str }) as Contract[];

  return { expiring, expired };
}

export function acknowledgeExpiredContracts(ids: number[]): number {
  const db = getDb();
  const now = new Date().toISOString();
  const todayStr = localDateStr(new Date());
  const placeholders = ids.map(() => '?').join(',');
  const result = db.prepare(
    `UPDATE contracts SET expiry_acknowledged_at = ? WHERE id IN (${placeholders}) AND expiry_date != '' AND expiry_date < ?`
  ).run(now, ...ids, todayStr);
  return result.changes;
}
