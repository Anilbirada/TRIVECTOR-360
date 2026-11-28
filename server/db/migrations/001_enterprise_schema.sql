-- Trivector 360 Enterprise Schema Migration 001
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Schema Migrations Tracker
CREATE TABLE IF NOT EXISTS schema_migrations (
  id SERIAL PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  applied_at TIMESTAMPTZ DEFAULT now()
);

-- 2. Enhanced Customer Fields
ALTER TABLE customers ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users(id);
ALTER TABLE customers ADD COLUMN IF NOT EXISTS pan TEXT;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS state_code TEXT DEFAULT '29';
ALTER TABLE customers ADD COLUMN IF NOT EXISTS credit_limit NUMERIC(14,2) DEFAULT 500000;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS payment_terms_days INT DEFAULT 30;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS rating TEXT DEFAULT 'A';
ALTER TABLE customers ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT true;

-- Customer Contact Persons
CREATE TABLE IF NOT EXISTS customer_contacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID REFERENCES customers(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  designation TEXT,
  is_primary BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 3. CRM & Lead Activity History
ALTER TABLE leads ADD COLUMN IF NOT EXISTS lost_reason TEXT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS converted_to_customer_id UUID REFERENCES customers(id);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS converted_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS lead_activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id UUID REFERENCES leads(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id),
  activity_type TEXT NOT NULL,
  notes TEXT NOT NULL,
  scheduled_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 4. Products Enhancements
ALTER TABLE products ADD COLUMN IF NOT EXISTS hsn_sac TEXT DEFAULT '8504';
ALTER TABLE products ADD COLUMN IF NOT EXISTS specifications JSONB DEFAULT '{}';

-- 5. Warehouses & Multi-warehouse Stock Ledger
CREATE TABLE IF NOT EXISTS warehouses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  address TEXT,
  state_code TEXT DEFAULT '29',
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS warehouse_stock (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  warehouse_id UUID REFERENCES warehouses(id) ON DELETE CASCADE,
  product_id UUID REFERENCES products(id) ON DELETE CASCADE,
  stock_qty NUMERIC(14,2) DEFAULT 0,
  reserved_qty NUMERIC(14,2) DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(warehouse_id, product_id)
);

CREATE TABLE IF NOT EXISTS stock_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  movement_no TEXT UNIQUE NOT NULL,
  product_id UUID REFERENCES products(id),
  warehouse_id UUID REFERENCES warehouses(id),
  movement_type TEXT NOT NULL,
  quantity NUMERIC(14,2) NOT NULL,
  unit_cost NUMERIC(14,2) DEFAULT 0,
  balance_after NUMERIC(14,2) NOT NULL,
  reference_type TEXT,
  reference_id UUID,
  notes TEXT,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 6. Suppliers & Procurement Management
CREATE TABLE IF NOT EXISTS suppliers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  supplier_code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  contact_name TEXT,
  email TEXT,
  phone TEXT,
  gstin TEXT,
  state_code TEXT DEFAULT '29',
  address TEXT,
  payment_terms_days INT DEFAULT 30,
  active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS purchase_requisitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  req_no TEXT UNIQUE NOT NULL,
  requested_by UUID REFERENCES users(id),
  department TEXT,
  priority TEXT DEFAULT 'Medium',
  status TEXT DEFAULT 'Draft',
  required_date DATE,
  notes TEXT,
  approved_by UUID REFERENCES users(id),
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS purchase_requisition_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  requisition_id UUID REFERENCES purchase_requisitions(id) ON DELETE CASCADE,
  product_id UUID REFERENCES products(id),
  description TEXT,
  quantity NUMERIC(14,2) NOT NULL,
  estimated_cost NUMERIC(14,2) DEFAULT 0
);

CREATE TABLE IF NOT EXISTS purchase_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  po_no TEXT UNIQUE NOT NULL,
  supplier_id UUID REFERENCES suppliers(id),
  requisition_id UUID REFERENCES purchase_requisitions(id),
  status TEXT DEFAULT 'Draft',
  expected_date DATE,
  subtotal NUMERIC(14,2) DEFAULT 0,
  tax_total NUMERIC(14,2) DEFAULT 0,
  grand_total NUMERIC(14,2) DEFAULT 0,
  payment_terms TEXT,
  terms_conditions TEXT,
  created_by UUID REFERENCES users(id),
  approved_by UUID REFERENCES users(id),
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS purchase_order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  po_id UUID REFERENCES purchase_orders(id) ON DELETE CASCADE,
  product_id UUID REFERENCES products(id),
  description TEXT,
  quantity NUMERIC(14,2) NOT NULL,
  unit_price NUMERIC(14,2) NOT NULL,
  gst_rate NUMERIC(5,2) DEFAULT 18,
  received_qty NUMERIC(14,2) DEFAULT 0,
  line_total NUMERIC(14,2) NOT NULL
);

CREATE TABLE IF NOT EXISTS goods_receipt_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  grn_no TEXT UNIQUE NOT NULL,
  po_id UUID REFERENCES purchase_orders(id),
  supplier_id UUID REFERENCES suppliers(id),
  warehouse_id UUID REFERENCES warehouses(id),
  received_date DATE DEFAULT CURRENT_DATE,
  supplier_challan_no TEXT,
  inspection_status TEXT DEFAULT 'Passed',
  notes TEXT,
  received_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS grn_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  grn_id UUID REFERENCES goods_receipt_notes(id) ON DELETE CASCADE,
  po_item_id UUID REFERENCES purchase_order_items(id),
  product_id UUID REFERENCES products(id),
  quantity_received NUMERIC(14,2) NOT NULL,
  quantity_accepted NUMERIC(14,2) NOT NULL,
  quantity_rejected NUMERIC(14,2) DEFAULT 0,
  rejection_reason TEXT
);

CREATE TABLE IF NOT EXISTS supplier_invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_no TEXT NOT NULL,
  po_id UUID REFERENCES purchase_orders(id),
  supplier_id UUID REFERENCES suppliers(id),
  invoice_date DATE DEFAULT CURRENT_DATE,
  due_date DATE,
  subtotal NUMERIC(14,2) DEFAULT 0,
  tax_total NUMERIC(14,2) DEFAULT 0,
  grand_total NUMERIC(14,2) DEFAULT 0,
  amount_paid NUMERIC(14,2) DEFAULT 0,
  status TEXT DEFAULT 'Pending',
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS supplier_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_no TEXT UNIQUE NOT NULL,
  supplier_id UUID REFERENCES suppliers(id),
  invoice_id UUID REFERENCES supplier_invoices(id),
  payment_date DATE DEFAULT CURRENT_DATE,
  amount NUMERIC(14,2) NOT NULL,
  payment_mode TEXT NOT NULL,
  reference_no TEXT,
  notes TEXT,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 7. Engineering & Project Management
CREATE TABLE IF NOT EXISTS projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_no TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  customer_id UUID REFERENCES customers(id),
  order_id UUID REFERENCES orders(id),
  manager_id UUID REFERENCES users(id),
  project_type TEXT DEFAULT 'Industrial Automation',
  status TEXT DEFAULT 'Planning',
  progress_pct INT DEFAULT 0,
  start_date DATE,
  target_date DATE,
  completion_date DATE,
  description TEXT,
  technical_specs JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS project_boms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
  bom_no TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  revision TEXT DEFAULT 'R0',
  status TEXT DEFAULT 'Draft',
  estimated_cost NUMERIC(14,2) DEFAULT 0,
  approved_by UUID REFERENCES users(id),
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS bom_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bom_id UUID REFERENCES project_boms(id) ON DELETE CASCADE,
  parent_item_id UUID REFERENCES bom_items(id),
  product_id UUID REFERENCES products(id),
  item_code TEXT,
  description TEXT NOT NULL,
  quantity NUMERIC(14,2) NOT NULL,
  unit TEXT DEFAULT 'Nos',
  estimated_rate NUMERIC(14,2) DEFAULT 0,
  actual_rate NUMERIC(14,2) DEFAULT 0,
  line_total NUMERIC(14,2) NOT NULL,
  status TEXT DEFAULT 'Pending'
);

CREATE TABLE IF NOT EXISTS project_milestones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  target_date DATE,
  status TEXT DEFAULT 'Pending',
  progress_pct INT DEFAULT 0,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS project_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
  milestone_id UUID REFERENCES project_milestones(id),
  title TEXT NOT NULL,
  description TEXT,
  assigned_to UUID REFERENCES users(id),
  due_date DATE,
  priority TEXT DEFAULT 'Medium',
  status TEXT DEFAULT 'To Do',
  dependency_task_id UUID REFERENCES project_tasks(id),
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS project_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  doc_type TEXT NOT NULL,
  file_url TEXT NOT NULL,
  file_size INT DEFAULT 0,
  revision TEXT DEFAULT 'R0',
  uploaded_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS quality_inspections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  inspection_no TEXT UNIQUE NOT NULL,
  project_id UUID REFERENCES projects(id),
  order_id UUID REFERENCES orders(id),
  inspection_type TEXT NOT NULL,
  inspector_id UUID REFERENCES users(id),
  checklist JSONB DEFAULT '[]',
  status TEXT DEFAULT 'Passed',
  remarks TEXT,
  inspected_at TIMESTAMPTZ DEFAULT now()
);

-- 8. Fulfilment & Delivery
CREATE TABLE IF NOT EXISTS delivery_challans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  challan_no TEXT UNIQUE NOT NULL,
  order_id UUID REFERENCES orders(id),
  customer_id UUID REFERENCES customers(id),
  warehouse_id UUID REFERENCES warehouses(id),
  transporter_name TEXT,
  vehicle_no TEXT,
  tracking_no TEXT,
  eway_bill_no TEXT,
  dispatch_date DATE DEFAULT CURRENT_DATE,
  estimated_delivery_date DATE,
  status TEXT DEFAULT 'Packed',
  notes TEXT,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS delivery_challan_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  challan_id UUID REFERENCES delivery_challans(id) ON DELETE CASCADE,
  order_item_id UUID REFERENCES order_items(id),
  product_id UUID REFERENCES products(id),
  quantity NUMERIC(14,2) NOT NULL,
  serial_numbers TEXT
);

CREATE TABLE IF NOT EXISTS delivery_proofs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  challan_id UUID REFERENCES delivery_challans(id) ON DELETE CASCADE,
  received_by_name TEXT NOT NULL,
  received_at TIMESTAMPTZ DEFAULT now(),
  photo_url TEXT,
  notes TEXT,
  confirmed_by UUID REFERENCES users(id)
);

-- 9. Quotations Enhancements
ALTER TABLE quotations ADD COLUMN IF NOT EXISTS revision INT DEFAULT 0;
ALTER TABLE quotations ADD COLUMN IF NOT EXISTS discount_pct NUMERIC(5,2) DEFAULT 0;
ALTER TABLE quotations ADD COLUMN IF NOT EXISTS rejection_reason TEXT;
ALTER TABLE quotations ADD COLUMN IF NOT EXISTS converted_to_order_id UUID REFERENCES orders(id);
ALTER TABLE quotations ADD COLUMN IF NOT EXISTS approved_by UUID REFERENCES users(id);

ALTER TABLE quotation_items ADD COLUMN IF NOT EXISTS hsn_sac TEXT DEFAULT '8504';
ALTER TABLE quotation_items ADD COLUMN IF NOT EXISTS discount_pct NUMERIC(5,2) DEFAULT 0;
ALTER TABLE quotation_items ADD COLUMN IF NOT EXISTS taxable_value NUMERIC(14,2) DEFAULT 0;
ALTER TABLE quotation_items ADD COLUMN IF NOT EXISTS cgst_amount NUMERIC(14,2) DEFAULT 0;
ALTER TABLE quotation_items ADD COLUMN IF NOT EXISTS sgst_amount NUMERIC(14,2) DEFAULT 0;
ALTER TABLE quotation_items ADD COLUMN IF NOT EXISTS igst_amount NUMERIC(14,2) DEFAULT 0;

-- 10. Finance & Invoicing Enhancements
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS place_of_supply TEXT DEFAULT 'Karnataka';
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS company_gstin TEXT DEFAULT '29AABCT1360Z1Z5';
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS customer_gstin TEXT;
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS cgst_amount NUMERIC(14,2) DEFAULT 0;
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS sgst_amount NUMERIC(14,2) DEFAULT 0;
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS igst_amount NUMERIC(14,2) DEFAULT 0;
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS irn TEXT;
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS qr_code TEXT;

CREATE TABLE IF NOT EXISTS invoice_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id UUID REFERENCES invoices(id) ON DELETE CASCADE,
  product_id UUID REFERENCES products(id),
  description TEXT,
  hsn_sac TEXT DEFAULT '8504',
  quantity NUMERIC(14,2) NOT NULL,
  unit_price NUMERIC(14,2) NOT NULL,
  discount_amount NUMERIC(14,2) DEFAULT 0,
  taxable_value NUMERIC(14,2) NOT NULL,
  gst_rate NUMERIC(5,2) DEFAULT 18,
  cgst_amount NUMERIC(14,2) DEFAULT 0,
  sgst_amount NUMERIC(14,2) DEFAULT 0,
  igst_amount NUMERIC(14,2) DEFAULT 0,
  line_total NUMERIC(14,2) NOT NULL
);

CREATE TABLE IF NOT EXISTS payment_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_no TEXT UNIQUE NOT NULL,
  invoice_id UUID REFERENCES invoices(id),
  customer_id UUID REFERENCES customers(id),
  payment_date DATE DEFAULT CURRENT_DATE,
  amount NUMERIC(14,2) NOT NULL,
  payment_mode TEXT NOT NULL,
  reference_no TEXT,
  notes TEXT,
  recorded_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS credit_debit_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  note_no TEXT UNIQUE NOT NULL,
  note_type TEXT NOT NULL,
  invoice_id UUID REFERENCES invoices(id),
  customer_id UUID REFERENCES customers(id),
  amount NUMERIC(14,2) NOT NULL,
  tax_amount NUMERIC(14,2) DEFAULT 0,
  total_amount NUMERIC(14,2) NOT NULL,
  reason TEXT NOT NULL,
  approved_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 11. Service, Warranty & AMC
CREATE TABLE IF NOT EXISTS amc_contracts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_no TEXT UNIQUE NOT NULL,
  customer_id UUID REFERENCES customers(id),
  title TEXT NOT NULL,
  contract_type TEXT DEFAULT 'Comprehensive AMC',
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  contract_value NUMERIC(14,2) DEFAULT 0,
  visits_per_year INT DEFAULT 4,
  visits_completed INT DEFAULT 0,
  status TEXT DEFAULT 'Active',
  terms TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS warranties (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID REFERENCES customers(id),
  product_id UUID REFERENCES products(id),
  serial_no TEXT NOT NULL,
  order_id UUID REFERENCES orders(id),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  status TEXT DEFAULT 'Active',
  terms TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS service_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_no TEXT UNIQUE NOT NULL,
  customer_id UUID REFERENCES customers(id),
  contract_id UUID REFERENCES amc_contracts(id),
  warranty_id UUID REFERENCES warranties(id),
  equipment_name TEXT NOT NULL,
  serial_no TEXT,
  priority TEXT DEFAULT 'Medium',
  category TEXT DEFAULT 'Breakdown',
  issue_description TEXT NOT NULL,
  status TEXT DEFAULT 'Open',
  assigned_engineer_id UUID REFERENCES users(id),
  sla_due_date TIMESTAMPTZ,
  resolution_notes TEXT,
  customer_rating INT,
  closed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS service_visits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_no TEXT UNIQUE NOT NULL,
  ticket_id UUID REFERENCES service_tickets(id) ON DELETE CASCADE,
  engineer_id UUID REFERENCES users(id),
  visit_date DATE DEFAULT CURRENT_DATE,
  check_in_time TIMESTAMPTZ,
  check_out_time TIMESTAMPTZ,
  work_summary TEXT NOT NULL,
  spare_parts_consumed JSONB DEFAULT '[]',
  customer_signatory_name TEXT,
  status TEXT DEFAULT 'Completed',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 12. HR, Departments & Holidays
CREATE TABLE IF NOT EXISTS departments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT UNIQUE NOT NULL,
  head_id UUID REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS holidays (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  holiday_name TEXT NOT NULL,
  holiday_date DATE UNIQUE NOT NULL,
  is_optional BOOLEAN DEFAULT false
);

-- 13. Notifications Engine
CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  channel TEXT DEFAULT 'in_app',
  entity_type TEXT,
  entity_id UUID,
  is_read BOOLEAN DEFAULT false,
  sent_at TIMESTAMPTZ DEFAULT now()
);

-- 14. AI Document Knowledge Base & Query Logs
CREATE TABLE IF NOT EXISTS ai_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  filename TEXT NOT NULL,
  file_path TEXT,
  content_text TEXT NOT NULL,
  chunk_count INT DEFAULT 0,
  metadata JSONB DEFAULT '{}',
  uploaded_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ai_document_chunks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID REFERENCES ai_documents(id) ON DELETE CASCADE,
  chunk_index INT NOT NULL,
  chunk_text TEXT NOT NULL,
  embedding_vector TEXT,
  metadata JSONB DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS ai_query_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id),
  capability TEXT NOT NULL,
  query TEXT NOT NULL,
  response TEXT NOT NULL,
  sources JSONB DEFAULT '[]',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Create Indexes for performance
CREATE INDEX IF NOT EXISTS idx_stock_movements_prod ON stock_movements(product_id, created_at);
CREATE INDEX IF NOT EXISTS idx_warehouse_stock_lookup ON warehouse_stock(warehouse_id, product_id);
CREATE INDEX IF NOT EXISTS idx_projects_customer ON projects(customer_id);
CREATE INDEX IF NOT EXISTS idx_service_tickets_customer ON service_tickets(customer_id);
CREATE INDEX IF NOT EXISTS idx_service_tickets_status ON service_tickets(status);
CREATE INDEX IF NOT EXISTS idx_invoices_customer ON invoices(customer_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read);
CREATE INDEX IF NOT EXISTS idx_ai_chunks_doc ON ai_document_chunks(document_id);
