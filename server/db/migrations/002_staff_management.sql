-- ============================================================================
-- TRIVECTOR 360 - STAFF MANAGEMENT & EMPLOYEE LIFECYCLE SCHEMA (002)
-- ============================================================================

-- 1. Departments enhancements
ALTER TABLE departments ADD COLUMN IF NOT EXISTS code TEXT;
ALTER TABLE departments ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE departments ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'Active';
ALTER TABLE departments ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now();

-- 2. Designations table
CREATE TABLE IF NOT EXISTS designations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
  description TEXT,
  reporting_level INT DEFAULT 1,
  status TEXT DEFAULT 'Active',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_designations_dept ON designations(department_id);

-- 3. Enhance Employees Table
ALTER TABLE employees ADD COLUMN IF NOT EXISTS first_name TEXT;
ALTER TABLE employees ADD COLUMN IF NOT EXISTS last_name TEXT;
ALTER TABLE employees ADD COLUMN IF NOT EXISTS work_email TEXT;
ALTER TABLE employees ADD COLUMN IF NOT EXISTS phone TEXT;
ALTER TABLE employees ADD COLUMN IF NOT EXISTS personal_email TEXT;
ALTER TABLE employees ADD COLUMN IF NOT EXISTS personal_phone TEXT;
ALTER TABLE employees ADD COLUMN IF NOT EXISTS department_id UUID REFERENCES departments(id) ON DELETE SET NULL;
ALTER TABLE employees ADD COLUMN IF NOT EXISTS designation_id UUID REFERENCES designations(id) ON DELETE SET NULL;
ALTER TABLE employees ADD COLUMN IF NOT EXISTS employment_type TEXT DEFAULT 'Full-Time';
ALTER TABLE employees ADD COLUMN IF NOT EXISTS work_location TEXT DEFAULT 'Bangalore HQ';
ALTER TABLE employees ADD COLUMN IF NOT EXISTS profile_photo TEXT;
ALTER TABLE employees ADD COLUMN IF NOT EXISTS job_description TEXT;
ALTER TABLE employees ADD COLUMN IF NOT EXISTS is_archived BOOLEAN DEFAULT false;
ALTER TABLE employees ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT now();
ALTER TABLE employees ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now();

-- Indexes for performance & search
CREATE INDEX IF NOT EXISTS idx_employees_code ON employees(employee_code);
CREATE INDEX IF NOT EXISTS idx_employees_status ON employees(employment_status);
CREATE INDEX IF NOT EXISTS idx_employees_dept ON employees(department_id);
CREATE INDEX IF NOT EXISTS idx_employees_desig ON employees(designation_id);
CREATE INDEX IF NOT EXISTS idx_employees_user ON employees(user_id);
CREATE INDEX IF NOT EXISTS idx_employees_email ON employees(work_email);
CREATE INDEX IF NOT EXISTS idx_employees_archived ON employees(is_archived);

-- 4. Employee Invitations & Onboarding
CREATE TABLE IF NOT EXISTS employee_invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID REFERENCES employees(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  token TEXT UNIQUE NOT NULL,
  role_id UUID REFERENCES roles(id) ON DELETE SET NULL,
  status TEXT DEFAULT 'Pending',
  expires_at TIMESTAMPTZ NOT NULL,
  accepted_at TIMESTAMPTZ,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_employee_invitations_token ON employee_invitations(token);
CREATE INDEX IF NOT EXISTS idx_employee_invitations_email ON employee_invitations(email);
CREATE INDEX IF NOT EXISTS idx_employee_invitations_status ON employee_invitations(status);

-- 5. Employee Lifecycle Audit & History
CREATE TABLE IF NOT EXISTS employee_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID REFERENCES employees(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  old_values JSONB DEFAULT '{}',
  new_values JSONB DEFAULT '{}',
  changed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_employee_history_emp ON employee_history(employee_id);
CREATE INDEX IF NOT EXISTS idx_employee_history_created ON employee_history(created_at);

-- 6. Employee Private Document Management
CREATE TABLE IF NOT EXISTS employee_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID REFERENCES employees(id) ON DELETE CASCADE,
  document_name TEXT NOT NULL,
  document_type TEXT NOT NULL DEFAULT 'Other',
  file_path TEXT NOT NULL,
  file_size INT DEFAULT 0,
  mime_type TEXT,
  uploaded_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_employee_docs_emp ON employee_documents(employee_id);

-- 7. Seed Standard Departments if missing
INSERT INTO departments (name, code, description) VALUES
  ('Administration', 'ADM', 'Executive leadership and company administration'),
  ('Sales & Business Development', 'SLS', 'Industrial automation sales, quotations and client acquisition'),
  ('Marketing', 'MKT', 'Campaigns, brand promotion and lead generation'),
  ('Industrial Automation & Engineering', 'ENG', 'Robotics, PLC programming, control panel design and BOMs'),
  ('Procurement & Supply Chain', 'PRC', 'VFDs, motors, components sourcing and vendor management'),
  ('Inventory & Warehouses', 'INV', 'Storekeeping, spares stock and dispatch staging'),
  ('Fulfilment & Logistics', 'DEL', 'Material delivery challans, dispatches and installation'),
  ('Finance & Corporate Accounts', 'FIN', 'Invoicing, GST compliance, audits and financial ledgers'),
  ('Human Resources', 'HR', 'Employee onboarding, talent management, payroll and policies'),
  ('Customer Support & AMC', 'SUP', 'Client inquiries, warranties, support tickets and AMC services'),
  ('After-Sales & Field Service', 'SRV', 'Onsite commissioning, preventive maintenance and troubleshooting')
ON CONFLICT (name) DO UPDATE SET
  code = COALESCE(departments.code, EXCLUDED.code),
  description = COALESCE(departments.description, EXCLUDED.description);

-- 8. Seed Standard Designations linked to departments
DO $$
DECLARE
  dept_rec RECORD;
BEGIN
  -- Engineering
  SELECT id INTO dept_rec FROM departments WHERE name LIKE '%Engineering%' LIMIT 1;
  IF dept_rec.id IS NOT NULL THEN
    INSERT INTO designations (name, department_id, description, reporting_level) VALUES
      ('Principal Automation Architect', dept_rec.id, 'Solution design for robotics and drives', 4),
      ('Senior Robotics Engineer', dept_rec.id, 'Industrial robotics integration and commissioning', 3),
      ('PLC Programmer', dept_rec.id, 'PLC/SCADA logic and control engineering', 2),
      ('Electrical CAD Designer', dept_rec.id, 'Schematics, panel wiring and BOM layout', 2)
    ON CONFLICT DO NOTHING;
  END IF;

  -- Sales
  SELECT id INTO dept_rec FROM departments WHERE name LIKE '%Sales%' LIMIT 1;
  IF dept_rec.id IS NOT NULL THEN
    INSERT INTO designations (name, department_id, description, reporting_level) VALUES
      ('VP Sales & Accounts', dept_rec.id, 'Commercial revenue and client relations', 4),
      ('Senior Account Executive', dept_rec.id, 'Industrial client management and quotations', 3),
      ('Business Development Rep', dept_rec.id, 'Lead qualification and prospecting', 1)
    ON CONFLICT DO NOTHING;
  END IF;

  -- Procurement
  SELECT id INTO dept_rec FROM departments WHERE name LIKE '%Procurement%' LIMIT 1;
  IF dept_rec.id IS NOT NULL THEN
    INSERT INTO designations (name, department_id, description, reporting_level) VALUES
      ('Procurement Manager', dept_rec.id, 'Vendor sourcing and purchase orders', 3),
      ('Buyer & Stores Executive', dept_rec.id, 'Daily component ordering and stores receipt', 2)
    ON CONFLICT DO NOTHING;
  END IF;

  -- Service
  SELECT id INTO dept_rec FROM departments WHERE name LIKE '%Field Service%' OR name LIKE '%Service%' LIMIT 1;
  IF dept_rec.id IS NOT NULL THEN
    INSERT INTO designations (name, department_id, description, reporting_level) VALUES
      ('Field Service Manager', dept_rec.id, 'Field support and AMC operations', 3),
      ('Commissioning Engineer', dept_rec.id, 'Site installation and startup testing', 2),
      ('Service Technician', dept_rec.id, 'Routine maintenance and repairs', 1)
    ON CONFLICT DO NOTHING;
  END IF;

  -- HR
  SELECT id INTO dept_rec FROM departments WHERE name LIKE '%Human Resources%' LIMIT 1;
  IF dept_rec.id IS NOT NULL THEN
    INSERT INTO designations (name, department_id, description, reporting_level) VALUES
      ('HR Manager', dept_rec.id, 'People operations, recruitment and staff welfare', 3),
      ('HR Operations Executive', dept_rec.id, 'Employee records, attendance and onboarding', 2)
    ON CONFLICT DO NOTHING;
  END IF;

  -- Finance
  SELECT id INTO dept_rec FROM departments WHERE name LIKE '%Finance%' LIMIT 1;
  IF dept_rec.id IS NOT NULL THEN
    INSERT INTO designations (name, department_id, description, reporting_level) VALUES
      ('Finance Controller', dept_rec.id, 'Financial planning, audits and ledger management', 4),
      ('Senior Tax & GST Accountant', dept_rec.id, 'GST filings, accounts payable and receivables', 2)
    ON CONFLICT DO NOTHING;
  END IF;

  -- Admin / Leadership
  SELECT id INTO dept_rec FROM departments WHERE name LIKE '%Administration%' LIMIT 1;
  IF dept_rec.id IS NOT NULL THEN
    INSERT INTO designations (name, department_id, description, reporting_level) VALUES
      ('Chief Executive Officer', dept_rec.id, 'Executive direction and operations', 5),
      ('General Manager', dept_rec.id, 'Plant operations and business execution', 4),
      ('Operations Executive', dept_rec.id, 'Day-to-day administrative execution', 2)
    ON CONFLICT DO NOTHING;
  END IF;
END $$;

-- 9. Backfill existing employees with first_name, last_name, email, phone from users table
UPDATE employees e
SET 
  first_name = COALESCE(e.first_name, split_part(u.name, ' ', 1)),
  last_name = COALESCE(e.last_name, NULLIF(substr(u.name, length(split_part(u.name, ' ', 1)) + 2), ''), split_part(u.name, ' ', 1)),
  work_email = COALESCE(e.work_email, u.email),
  phone = COALESCE(e.phone, u.phone, '+91 98450 00000'),
  department_id = COALESCE(e.department_id, d.id),
  designation_id = COALESCE(e.designation_id, des.id),
  employment_status = COALESCE(e.employment_status, CASE WHEN u.active = false THEN 'Inactive' ELSE 'Active' END)
FROM users u
LEFT JOIN departments d ON lower(d.name) = lower(u.department)
LEFT JOIN designations des ON lower(des.name) = lower(u.department)
WHERE e.user_id = u.id AND (e.work_email IS NULL OR e.first_name IS NULL);
