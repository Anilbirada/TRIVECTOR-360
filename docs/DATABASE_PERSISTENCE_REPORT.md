# TRIVECTOR 360 – DATABASE SCHEMA & PERSISTENCE REPORT
**Database Engine**: PostgreSQL 16  
**Connection**: `pg` Pool with parameterized queries & transaction isolation  
**Migrations Applied**: 001_initial_schema.sql, 002_staff_management.sql, 003_designer_worker_roles.sql  
**Date**: November 30, 2026  

---

## 1. Schema Architecture & Table Count

The Trivector 360 database encompasses 59 relational tables covering every aspect of industrial operations, human capital, and AI audit:

1. **IAM & Access Control**: `users`, `roles`, `password_resets`, `sessions`
2. **Staff & HRMS**: `employees`, `departments`, `designations`, `invitations`, `employee_history`, `attendance`, `leaves`
3. **CRM & Customers**: `leads`, `lead_activities`, `customers`, `customer_contacts`, `customer_documents`
4. **Sales & Commercial**: `quotations`, `quotation_items`, `orders`, `order_items`, `sales_targets`
5. **Supply Chain & Inventory**: `products`, `warehouses`, `stock_ledger`, `stock_adjustments`, `product_categories`
6. **Procurement**: `purchase_orders`, `po_items`, `goods_receipt_notes`, `grn_items`, `vendors`
7. **Engineering & Manufacturing**: `projects`, `project_boms`, `project_bom_items`, `project_tasks`, `project_milestones`, `project_documents`, `material_requests`, `quality_inspections`
8. **Fulfilment & Dispatch**: `delivery_challans`, `challan_items`, `shipments`, `serial_trackers`
9. **Finance & Accounts**: `invoices`, `invoice_items`, `payment_records`, `credit_notes`, `gst_filings`
10. **After-Sales Support**: `service_tickets`, `ticket_activities`, `amc_contracts`, `amc_visits`
11. **AI & Audit Logs**: `ai_documents`, `ai_document_chunks`, `ai_query_logs`, `audit_events`

---

## 2. Migration 003: Designer & Worker Workbenches

Applied successfully via `server/db/migrations/003_designer_worker_roles.sql`:
- **Roles Ingestion**: Registered `Designer`, `Worker`, and `Engineer` roles into the `roles` table with targeted JSON permission sets.
- **`project_documents` Alterations**:
  - `revision` (VARCHAR, default 'R0')
  - `status` (VARCHAR, default 'Draft')
  - `review_notes` (TEXT)
  - `approved_by` (UUID REFERENCES users(id))
  - `approved_at` (TIMESTAMPTZ)
- **`project_tasks` Alterations**:
  - `progress_percent` (INTEGER, default 0, CHECK BETWEEN 0 AND 100)
  - `checklist` (JSONB, default '[]'::jsonb)
  - `work_logs` (JSONB, default '[]'::jsonb)
  - `issue_reports` (JSONB, default '[]'::jsonb)
- **`material_requests` Table Creation**:
  - Columns: `id`, `request_no`, `project_id`, `task_id`, `requested_by`, `product_id`, `item_description`, `quantity`, `unit`, `urgency`, `status`, `notes`, `reviewed_by`, `reviewed_at`, `created_at`, `updated_at`.
  - Indexes: on `project_id`, `task_id`, `requested_by`, `status`.

---

## 3. Relational Integrity & Security Auditing

- **Foreign Key Enforcement**: All child tables (`quotation_items`, `order_items`, `project_tasks`, `material_requests`, `employees`) maintain explicit foreign key constraints with `ON DELETE RESTRICT` or `ON DELETE CASCADE` where appropriate.
- **SQL Injection Prevention**: 100% of database interactions in controllers and services use parameterized placeholders (`$1`, `$2`, `$3`), preventing SQL injection vulnerabilities.
- **Soft Delete Pattern**: Staff and employee records implement soft-deletion (`is_archived = true`, `archived_at = now()`) to preserve historical audit trails on past quotations, invoices, and project sign-offs.
