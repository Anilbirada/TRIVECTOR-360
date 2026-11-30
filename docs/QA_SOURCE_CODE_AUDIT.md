# TRIVECTOR 360 – MASTER QA & SOURCE CODE AUDIT REPORT
**Document Reference**: `QA-AUD-2026-11`  
**Application**: Trivector 360 – Enterprise Industrial Automation CRM + ERP  
**Auditor**: Senior QA Engineering, Security & Enterprise Architecture Team  
**Scope**: Full Stack (Frontend React 18 / Vite, Node.js Express API, PostgreSQL 16, Auth/RBAC, AI Copilot, Production & Render Config)  
**Date**: November 30, 2026  

---

## 1. EXECUTIVE SUMMARY

An exhaustive, line-by-line inspection of the Trivector 360 repository was conducted across all 15 operational business modules, database schemas, authentication middleware, REST APIs, frontend components, AI Copilot pipelines, and deployment manifests.

### Overall Codebase Posture
- **Foundation**: Robust PostgreSQL database schema with 59 tables covering industrial ERP flows (CRM, Quotations, Sales Orders, BOMs, Procurement, Inventory Stock Ledgers, Challans, Invoices, Service AMC, HRMS, and Staff Management).
- **Core Strengths**: Relational integrity, double-entry inventory ledger movements (`stock_movements`), GST calculation logic, and comprehensive Staff Management module with RBAC and lifecycle management.
- **Critical Vulnerabilities & Bugs Found During Audit**:
  1. **AI Chatbot Request Parameter Mismatch (CRITICAL BUG)**: Frontend sends `{ question: text, mode: aiMode }`, whereas the backend API in `ai.routes.js` strictly validates and expects `req.body.message`, causing HTTP 400 rejection on every assistant chat request.
  2. **Missing Essential Roles (RBAC GAP)**: The system defines 15 roles, but lacks dedicated roles for **Designer** and **Worker**, both of which require strict operational scoping (drawing revisions, BOM drafting, checklist execution, material requests, and isolation from financial/customer records).
  3. **Role-Specific Dashboards**: Designers, Workers, and Engineers lack tailored dashboard views and instead see administrative ERP stats when logged in.
  4. **Password Management & Individual Credential Isolation**: Need for strict individual passwords, secure onboarding password setup, and password change endpoints for all 17 distinct enterprise roles.
  5. **Validation Inconsistencies**: Several create/update API endpoints lack centralized Zod schemas, returning unformatted 500 database errors rather than structured field-level 400 validation messages.
  6. **Production Demo Mode Leakage**: Certain demo banners and 1-click accounts need comprehensive environment variable enforcement (`APP_ENV=production`, `DEMO_MODE=false`) to ensure clean zero-state initialization.

---

## 2. DETAILED AUDIT BY MODULE

### A. Authentication & User Management
- **Status**: Mostly functional with specific security enhancements needed.
- **Working Features**:
  - JWT generation (12h expiration) and bcrypt hashing (cost factor 10–12).
  - Login (`/api/auth/login`) with deactivated account detection (`HTTP 403 Forbidden`).
  - Self-service registration (`/api/auth/register`) strictly restricted to Customer role.
  - Password change endpoint (`/api/auth/change-password`).
  - Staff Onboarding invitation with 64-char single-use cryptographic tokens.
- **Identified Defects & Gaps**:
  - Absence of dedicated `Designer` and `Worker` role records in `roles` table.
  - Lack of test staging accounts with individual passwords for every enterprise role.
  - Public demo credentials auto-population must be completely hidden when `DEMO_MODE=false`.

### B. Role-Based Access Control (RBAC)
- **Status**: Implemented at middleware level, but requires role expansion.
- **Working Features**:
  - `authenticate` middleware verifies Bearer JWT and resolves `req.user`.
  - `authorize(...roles)` and `requirePermission(perm)` enforce route authorization.
  - Customer portal account isolation strictly checks `req.user.customerId`.
- **Identified Defects & Gaps**:
  - `Designer` role must be granted: `engineering.read`, `drawings.*`, `bom.draft`, `tasks.assigned`. Must be blocked from financial data, user admin, customer data, and system settings.
  - `Worker` role must be granted: `tasks.assigned`, `tasks.progress`, `tasks.checklist`, `inventory.material_request`, `attendance.self`, `leaves.self`. Must be blocked from finance, customer lists, HR admin, and approvals.

### C. AI Chatbot & Knowledge Base (RAG)
- **Status**: Partially broken; requires integration repair.
- **Root Cause of Defect**:
  - Frontend (`main.jsx` line 365) sends payload `{ question: text, mode: aiMode }`.
  - Backend (`ai.routes.js` line 9) extracts `{ message } = req.body; if (!message) return res.status(400)`.
  - **Result**: Chatbot fails with `HTTP 400 Bad Request: Message is required`.
- **RAG & BI Capabilities**:
  - Document chunking and full-text keyword retrieval implemented in `ai.service.js`.
  - Database queries exist for revenue, active orders, low stock, and receivables.
  - Multi-turn conversation history is not currently passed from frontend to backend.
  - Safe fallback needed when `OPENAI_API_KEY` is not present, ensuring no fabricated specifications.

### D. CRM & Lead Management
- **Status**: Working.
- **Features**: Lead auto-numbering (`LD-XXX`), stage progression, salesperson assignment, conversion to customer profile.
- **Improvement**: Field-level validation on estimated deal values (prevent negative numbers) and phone number format.

### E. Products & Inventory Management
- **Status**: Working with robust ledger movements.
- **Features**: Product catalog with SKU, brand, unit prices, GST rates, stock on hand, and reorder levels.
- **Transaction Safety**: `stock_movements` table logs all adjustments, GRN receipts, and delivery dispatch deductions.
- **Improvement**: Add server-side validation to reject duplicate SKU entry with explicit 400 error rather than database constraint crash.

### F. Quotations & Sales Orders
- **Status**: Working.
- **Features**: Multi-line item quotations, accurate line-level GST calculations, quotation-to-sales-order conversion, order milestone tracking.

### G. Engineering, Design & Project Management
- **Status**: Working, but missing drawing revisions and designer document APIs.
- **Existing**: Projects, milestones, tasks, BOM creation, quality inspections.
- **Missing APIs**:
  - `POST /api/engineering/:id/documents` (upload drawings, CAD files, datasheets with revision tag `R0`, `R1`).
  - `GET /api/engineering/:id/documents` (list project drawings).
  - `POST /api/engineering/tasks/:id/work-log` (worker task updates, issue reports, material requests).

### H. Delivery, Fulfilment & AMC Service
- **Status**: Working.
- **Features**: Delivery challan generation (`DC-XXX`), proof of delivery (POD) capture, service tickets (`TCK-XXX`), warranty verification.

### I. Staff Management & HRMS
- **Status**: Production-ready.
- **Features**: Complete CRUD, departments, designations with reporting levels 1–5, employee history audit trail, account deactivation/restoration, and token invitations.
- **Recent Fix**: Modal backdrop and overlay styles aligned with fixed viewport centering (`z-index: 9999`).

---

## 3. MASTER DEFECT REGISTER (AUDIT PHASE)

| Defect ID | Module | Severity | Summary | Root Cause | Fix Plan |
|---|---|---|---|---|---|
| **DEF-01** | AI Assistant | **CRITICAL** | AI Assistant returns 400 Bad Request on all questions | Payload key mismatch: frontend sends `question`, backend expects `message` | Accept `req.body.message \|\| req.body.question` in backend; send multi-turn context |
| **DEF-02** | RBAC | **HIGH** | Missing `Designer` and `Worker` enterprise roles in database | Roles table only contains 15 default roles; Designer and Worker were omitted | Seed `Designer` and `Worker` roles with restricted permission arrays |
| **DEF-03** | Engineering | **HIGH** | Missing Drawing Revisions and Document upload endpoints | `engineering.routes.js` lacks routes for `project_documents` | Implement document upload and revision tracking routes |
| **DEF-04** | Engineering / Worker | **MEDIUM** | No worker task execution & issue reporting endpoint | Workers have no dedicated endpoint to log progress, checklists, and material requests | Add task execution and checklist submission endpoints in engineering service |
| **DEF-05** | Frontend UX | **MEDIUM** | Generic ERP dashboard shown to all roles | Role-specific views for Designers and Workers are not present | Implement specialized Designer workspace and Worker job instruction dashboards |
| **DEF-06** | Validation | **MEDIUM** | Unhandled PostgreSQL constraint errors return generic 500 | Lack of structured input validation on products, leads, and orders | Implement Zod request schemas and structured 400 validation error formatting |
| **DEF-07** | Production Config | **LOW** | Demo quick-login pills displayed in production if env unset | Needs explicit `IS_DEMO_ENABLED` checks and production sanitization | Ensure `APP_ENV=production` & `DEMO_MODE=false` disables all demo data & UI badges |

---

## 4. IMMEDIATE ACTION PLAN

1. **Phase 2**: Add `Designer`, `Worker`, and `Engineer` roles into the PostgreSQL database with precise permission matrices.
2. **Phase 3**: Create dedicated test accounts with individual credentials for all 17 roles.
3. **Phase 4**: Implement missing Drawing Revisions (`project_documents`) and Worker Task Execution APIs.
4. **Phase 5**: Repair AI Chatbot backend (`message || question`), wire multi-turn conversation memory, and enforce permission checks on business data retrieval.
5. **Phase 6**: Implement role-specific frontend dashboards for Designer (drawings, BOM drafts) and Worker (tasks, checklists, material requests).
6. **Phase 7**: Add comprehensive Zod input validation across critical business endpoints.
7. **Phase 8**: Write and execute end-to-end automated test suites covering all 17 roles and 7 business workflows.
8. **Phase 9**: Perform live browser verification across responsive viewports.
9. **Phase 10**: Synchronize and push all tested code to GitHub `main` branch.
