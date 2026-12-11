CREATE TABLE IF NOT EXISTS relics (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  warehouse_number TEXT DEFAULT '',
  shelf_number TEXT DEFAULT '',
  excavation_info TEXT DEFAULT '',
  artifact_name TEXT NOT NULL,
  material TEXT DEFAULT '',
  status TEXT DEFAULT '在存放地' CHECK(status IN ('在存放地', '已取出')),
  other_info TEXT DEFAULT '',
  photo_path TEXT DEFAULT '',
  remarks TEXT DEFAULT '',
  created_at DATETIME DEFAULT (datetime('now', 'localtime')),
  updated_at DATETIME DEFAULT (datetime('now', 'localtime'))
);

CREATE TABLE IF NOT EXISTS checkout_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  relic_id INTEGER NOT NULL,
  checkout_time DATETIME DEFAULT (datetime('now', 'localtime')),
  checkout_person TEXT NOT NULL DEFAULT '',
  purpose TEXT DEFAULT '',
  destination TEXT DEFAULT '',
  created_at DATETIME DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (relic_id) REFERENCES relics(id)
);

CREATE TABLE IF NOT EXISTS checkin_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  relic_id INTEGER NOT NULL,
  checkout_record_id INTEGER NOT NULL,
  checkin_time DATETIME DEFAULT (datetime('now', 'localtime')),
  checkin_person TEXT NOT NULL DEFAULT '',
  condition_notes TEXT DEFAULT '',
  remarks TEXT DEFAULT '',
  created_at DATETIME DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (relic_id) REFERENCES relics(id),
  FOREIGN KEY (checkout_record_id) REFERENCES checkout_records(id)
);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT DEFAULT 'user' CHECK(role IN ('admin', 'user')),
  display_name TEXT DEFAULT '',
  created_at DATETIME DEFAULT (datetime('now', 'localtime'))
);

CREATE INDEX IF NOT EXISTS idx_relics_status ON relics(status);
CREATE INDEX IF NOT EXISTS idx_relics_artifact_name ON relics(artifact_name);
CREATE INDEX IF NOT EXISTS idx_checkout_records_relic_id ON checkout_records(relic_id);
CREATE INDEX IF NOT EXISTS idx_checkin_records_relic_id ON checkin_records(relic_id);

-- 仓库工具管理
CREATE TABLE IF NOT EXISTS tools (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tool_name TEXT NOT NULL,
  category TEXT DEFAULT '',
  unit TEXT DEFAULT '件',
  quantity INTEGER DEFAULT 1,
  warehouse_location TEXT DEFAULT '',
  status TEXT DEFAULT '在存放地' CHECK(status IN ('在存放地','已取出')),
  responsible_person TEXT DEFAULT '',
  purchase_date TEXT DEFAULT '',
  remarks TEXT DEFAULT '',
  created_at DATETIME DEFAULT (datetime('now','localtime')),
  updated_at DATETIME DEFAULT (datetime('now','localtime'))
);

CREATE TABLE IF NOT EXISTS tool_checkout_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tool_id INTEGER NOT NULL,
  checkout_time DATETIME DEFAULT (datetime('now','localtime')),
  checkout_person TEXT NOT NULL DEFAULT '',
  purpose TEXT DEFAULT '',
  destination TEXT DEFAULT '',
  checkout_quantity INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT (datetime('now','localtime')),
  FOREIGN KEY (tool_id) REFERENCES tools(id)
);

CREATE TABLE IF NOT EXISTS tool_checkin_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tool_id INTEGER NOT NULL,
  checkout_record_id INTEGER NOT NULL,
  checkin_time DATETIME DEFAULT (datetime('now','localtime')),
  checkin_person TEXT NOT NULL DEFAULT '',
  condition_notes TEXT DEFAULT '',
  remarks TEXT DEFAULT '',
  checkin_quantity INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT (datetime('now','localtime')),
  FOREIGN KEY (tool_id) REFERENCES tools(id),
  FOREIGN KEY (checkout_record_id) REFERENCES tool_checkout_records(id)
);

CREATE INDEX IF NOT EXISTS idx_tools_status ON tools(status);
CREATE INDEX IF NOT EXISTS idx_tool_checkout_records_tool_id ON tool_checkout_records(tool_id);
CREATE INDEX IF NOT EXISTS idx_tool_checkin_records_tool_id ON tool_checkin_records(tool_id);

-- 记账
CREATE TABLE IF NOT EXISTS transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  transaction_date TEXT NOT NULL DEFAULT '',
  type TEXT NOT NULL DEFAULT '支出' CHECK(type IN ('收入','支出')),
  category TEXT DEFAULT '',
  amount REAL NOT NULL DEFAULT 0,
  description TEXT DEFAULT '',
  payment_method TEXT DEFAULT '',
  handler TEXT DEFAULT '',
  remarks TEXT DEFAULT '',
  ledger_type TEXT DEFAULT '工作' CHECK(ledger_type IN ('生活','工作')),
  funding_source TEXT DEFAULT '',
  reimbursement_status TEXT DEFAULT '未报销' CHECK(reimbursement_status IN ('已报销','未报销')),
  loan_id INTEGER DEFAULT NULL,
  created_at DATETIME DEFAULT (datetime('now','localtime')),
  updated_at DATETIME DEFAULT (datetime('now','localtime'))
);

CREATE TABLE IF NOT EXISTS transaction_categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('收入','支出')),
  sort_order INTEGER DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_transactions_type ON transactions(type);
CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(transaction_date);

-- 田野用车使用登记
CREATE TABLE IF NOT EXISTS vehicle_usage (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  usage_date TEXT NOT NULL DEFAULT '',
  usage_time_start TEXT DEFAULT '',
  usage_time_end TEXT DEFAULT '',
  license_plate TEXT NOT NULL DEFAULT '',
  user_name TEXT DEFAULT '',
  purpose TEXT DEFAULT '',
  remarks TEXT DEFAULT '',
  created_at DATETIME DEFAULT (datetime('now','localtime')),
  updated_at DATETIME DEFAULT (datetime('now','localtime'))
);

-- 固定资产登记
CREATE TABLE IF NOT EXISTS fixed_assets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  asset_number TEXT NOT NULL DEFAULT '',
  asset_name TEXT NOT NULL,
  quantity INTEGER DEFAULT 1,
  brand TEXT DEFAULT '',
  model_spec TEXT DEFAULT '',
  production_date TEXT DEFAULT '',
  entry_date TEXT DEFAULT '',
  original_value REAL DEFAULT 0,
  user_name TEXT DEFAULT '',
  department TEXT DEFAULT '',
  location TEXT DEFAULT '',
  remarks TEXT DEFAULT '',
  created_at DATETIME DEFAULT (datetime('now','localtime')),
  updated_at DATETIME DEFAULT (datetime('now','localtime'))
);

-- 考古日记
CREATE TABLE IF NOT EXISTS excavation_diaries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  diary_date TEXT NOT NULL DEFAULT '',
  weather TEXT DEFAULT '',
  wind_direction TEXT DEFAULT '',
  humidity TEXT DEFAULT '',
  trench_number TEXT DEFAULT '',
  recorder TEXT DEFAULT '',
  content TEXT NOT NULL DEFAULT '',
  feature_data TEXT DEFAULT '',
  temperature TEXT DEFAULT '',
  workers TEXT DEFAULT '',
  status TEXT DEFAULT '已保存',
  created_at DATETIME DEFAULT (datetime('now','localtime')),
  updated_at DATETIME DEFAULT (datetime('now','localtime'))
);

-- 公章使用登记
CREATE TABLE IF NOT EXISTS seal_usage (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  usage_date TEXT NOT NULL DEFAULT '',
  purpose TEXT DEFAULT '',
  seal_count INTEGER DEFAULT 1,
  user_name TEXT DEFAULT '',
  remarks TEXT DEFAULT '',
  created_at DATETIME DEFAULT (datetime('now','localtime')),
  updated_at DATETIME DEFAULT (datetime('now','localtime'))
);

-- 田野考古发掘：遗迹（灰坑/房址等）主记录
CREATE TABLE IF NOT EXISTS excavation_features (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  feature_number TEXT NOT NULL DEFAULT '',
  feature_type TEXT DEFAULT '',
  trench_number TEXT DEFAULT '',
  position TEXT DEFAULT '',
  shape TEXT DEFAULT '',
  opening_size TEXT DEFAULT '',
  opening_depth TEXT DEFAULT '',
  depth TEXT DEFAULT '',
  bottom_size TEXT DEFAULT '',
  drawing_info TEXT DEFAULT '',
  photo_info TEXT DEFAULT '',
  excavation_process TEXT DEFAULT '',
  wall_bottom_detail TEXT DEFAULT '',
  stratigraphy TEXT DEFAULT '',
  dating TEXT DEFAULT '',
  function_nature TEXT DEFAULT '',
  sampling TEXT DEFAULT '',
  remarks TEXT DEFAULT '',
  recorder TEXT DEFAULT '',
  reviewer TEXT DEFAULT '',
  record_date TEXT DEFAULT '',
  site_name TEXT DEFAULT '牛头山遗址',
  district TEXT DEFAULT '',
  year TEXT DEFAULT '',
  created_at DATETIME DEFAULT (datetime('now','localtime')),
  updated_at DATETIME DEFAULT (datetime('now','localtime'))
);

-- 田野考古发掘：堆积层
CREATE TABLE IF NOT EXISTS feature_layers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  feature_id INTEGER NOT NULL,
  layer_number TEXT DEFAULT '',
  soil_color TEXT DEFAULT '',
  soil_texture TEXT DEFAULT '',
  density TEXT DEFAULT '',
  thickness TEXT DEFAULT '',
  distribution TEXT DEFAULT '',
  inclusions TEXT DEFAULT '',
  inclusions_json TEXT DEFAULT '',
  specimens_json TEXT DEFAULT '',
  soil_sample TEXT DEFAULT '',
  upper_interface TEXT DEFAULT '',
  lower_interface TEXT DEFAULT '',
  observation TEXT DEFAULT '',
  preservation TEXT DEFAULT '',
  cleaning_method TEXT DEFAULT '',
  deposit_nature TEXT DEFAULT '',
  depth_text TEXT DEFAULT '',
  remarks TEXT DEFAULT '',
  sort_order INTEGER DEFAULT 0,
  FOREIGN KEY (feature_id) REFERENCES excavation_features(id) ON DELETE CASCADE
);

-- 田野考古发掘：遗物
CREATE TABLE IF NOT EXISTS feature_artifacts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  feature_id INTEGER NOT NULL,
  layer_number TEXT DEFAULT '',
  type TEXT DEFAULT '',
  quantity TEXT DEFAULT '',
  number TEXT DEFAULT '',
  name TEXT DEFAULT '',
  description TEXT DEFAULT '',
  remarks TEXT DEFAULT '',
  sort_order INTEGER DEFAULT 0,
  FOREIGN KEY (feature_id) REFERENCES excavation_features(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_feature_layers_feature_id ON feature_layers(feature_id);
CREATE INDEX IF NOT EXISTS idx_feature_artifacts_feature_id ON feature_artifacts(feature_id);

-- 田野考古给号系统
CREATE TABLE IF NOT EXISTS numbering_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category TEXT NOT NULL DEFAULT '',
  trench_number TEXT DEFAULT '',
  position TEXT DEFAULT '',
  shape TEXT DEFAULT '',
  opening_size TEXT DEFAULT '',
  soil_texture TEXT DEFAULT '',
  soil_color TEXT DEFAULT '',
  inclusions TEXT DEFAULT '',
  stratigraphy TEXT DEFAULT '',
  remarks TEXT DEFAULT '',
  applicant TEXT DEFAULT '',
  apply_date TEXT DEFAULT '',
  status TEXT DEFAULT '待审批' CHECK(status IN ('待审批','已通过','已驳回','占号','待销号','已销号')),
  assigned_number TEXT DEFAULT '',
  reviewer TEXT DEFAULT '',
  review_date TEXT DEFAULT '',
  reject_reason TEXT DEFAULT '',
  pre_cancel_status TEXT DEFAULT '',
  created_at DATETIME DEFAULT (datetime('now','localtime')),
  updated_at DATETIME DEFAULT (datetime('now','localtime'))
);

CREATE INDEX IF NOT EXISTS idx_numbering_requests_status ON numbering_requests(status);
CREATE INDEX IF NOT EXISTS idx_numbering_requests_category ON numbering_requests(category);

-- 公账借款
CREATE TABLE IF NOT EXISTS loan_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  lender TEXT NOT NULL DEFAULT '',
  borrower TEXT NOT NULL DEFAULT '',
  amount REAL NOT NULL DEFAULT 0,
  purpose TEXT DEFAULT '',
  apply_date TEXT DEFAULT '',
  applicant TEXT DEFAULT '',
  status TEXT DEFAULT '待审批' CHECK(status IN ('待审批','已驳回','已放款','已还清')),
  project_lead_name TEXT DEFAULT '',
  project_lead_decision TEXT DEFAULT '' CHECK(project_lead_decision IN ('','通过','驳回')),
  project_lead_date TEXT DEFAULT '',
  finance_lead_name TEXT DEFAULT '',
  finance_lead_decision TEXT DEFAULT '' CHECK(finance_lead_decision IN ('','通过','驳回')),
  finance_lead_date TEXT DEFAULT '',
  reject_reason TEXT DEFAULT '',
  created_at DATETIME DEFAULT (datetime('now','localtime')),
  updated_at DATETIME DEFAULT (datetime('now','localtime'))
);

CREATE TABLE IF NOT EXISTS loan_repayments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  loan_id INTEGER NOT NULL,
  amount REAL NOT NULL DEFAULT 0,
  repay_date TEXT DEFAULT '',
  handler TEXT DEFAULT '',
  remarks TEXT DEFAULT '',
  transaction_id INTEGER DEFAULT NULL,
  cascade INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT (datetime('now','localtime')),
  FOREIGN KEY (loan_id) REFERENCES loan_requests(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_loan_requests_status ON loan_requests(status);
CREATE INDEX IF NOT EXISTS idx_loan_repayments_loan_id ON loan_repayments(loan_id);

-- 合同台账
CREATE TABLE IF NOT EXISTS contracts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  contract_number TEXT DEFAULT '',
  contract_name TEXT NOT NULL,
  counterparty TEXT DEFAULT '',
  sign_date TEXT DEFAULT '',
  expiry_date TEXT DEFAULT '',
  amount REAL DEFAULT 0,
  handler TEXT DEFAULT '',
  remarks TEXT DEFAULT '',
  expiry_acknowledged_at TEXT DEFAULT '',
  created_at DATETIME DEFAULT (datetime('now','localtime')),
  updated_at DATETIME DEFAULT (datetime('now','localtime'))
);

CREATE INDEX IF NOT EXISTS idx_contracts_expiry_date ON contracts(expiry_date);
