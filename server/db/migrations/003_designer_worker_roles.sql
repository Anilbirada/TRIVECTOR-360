-- ============================================================================
-- 003_designer_worker_roles.sql
-- TRIVECTOR 360: DESIGNER & WORKER ROLES, DRAWING REVISIONS & TASK WORKFLOWS
-- ============================================================================

-- 1. Ensure all 17 Enterprise Roles are registered with comprehensive permissions
INSERT INTO roles (name, description, permissions)
VALUES 
  ('Designer', 'CAD/Electrical drawings, 3D models, drawing revisions R0-Rn, BOM drafting and engineering review submissions', 
   '["engineering.read", "projects.assigned", "drawings.*", "bom.draft", "bom.read", "tasks.assigned", "tasks.update", "attendance.self", "leaves.self", "employee.self"]'::jsonb),
  ('Worker', 'Panel assembly, wiring, field execution, checklist completion, material requests and work progress tracking', 
   '["tasks.assigned", "tasks.progress", "tasks.checklist", "inventory.material_request", "attendance.self", "leaves.self", "employee.self"]'::jsonb),
  ('Engineer', 'PLC/VFD programming, engineering assembly, testing, BOM management and quality inspections',
   '["engineering.read", "engineering.write", "projects.tasks", "bom.read", "bom.edit", "quality.read", "quality.write", "attendance.self", "leaves.self", "employee.self"]'::jsonb)
ON CONFLICT (name) DO UPDATE 
SET permissions = EXCLUDED.permissions, description = EXCLUDED.description;

-- 2. Enhance project_documents for drawing revisions & approvals
ALTER TABLE project_documents 
  ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'Draft' CHECK (status IN ('Draft', 'Submitted', 'Under Review', 'Approved', 'Revision Requested', 'Rejected')),
  ADD COLUMN IF NOT EXISTS approved_by UUID REFERENCES users(id),
  ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS review_notes TEXT,
  ADD COLUMN IF NOT EXISTS tags TEXT[] DEFAULT '{}';

-- 3. Enhance project_tasks for Worker execution & checklists
ALTER TABLE project_tasks
  ADD COLUMN IF NOT EXISTS progress_percent INT DEFAULT 0 CHECK (progress_percent >= 0 AND progress_percent <= 100),
  ADD COLUMN IF NOT EXISTS checklist JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS work_logs JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS issue_reports JSONB DEFAULT '[]'::jsonb;

-- 4. Create material_requests table for Worker job site requests
CREATE TABLE IF NOT EXISTS material_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_no TEXT UNIQUE NOT NULL,
  project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
  task_id UUID REFERENCES project_tasks(id) ON DELETE SET NULL,
  requested_by UUID REFERENCES users(id) ON DELETE CASCADE,
  product_id UUID REFERENCES products(id) ON DELETE SET NULL,
  item_description TEXT NOT NULL,
  quantity INT NOT NULL CHECK (quantity > 0),
  unit TEXT DEFAULT 'Nos',
  status TEXT DEFAULT 'Pending' CHECK (status IN ('Pending', 'Approved', 'Issued', 'Rejected')),
  urgency TEXT DEFAULT 'Normal' CHECK (urgency IN ('Low', 'Normal', 'High', 'Urgent')),
  notes TEXT,
  reviewed_by UUID REFERENCES users(id),
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_material_req_project ON material_requests(project_id);
CREATE INDEX IF NOT EXISTS idx_material_req_user ON material_requests(requested_by);
CREATE INDEX IF NOT EXISTS idx_material_req_status ON material_requests(status);
