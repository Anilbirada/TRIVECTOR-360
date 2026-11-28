# Trivector 360 – User Roles & Permission Matrix

Trivector 360 implements a database-driven Role-Based Access Control (RBAC) system with 15 specialized roles designed for industrial automation, engineering, and manufacturing enterprises.

## 1. Role Hierarchy & Responsibilities

| # | Role Name | Primary Responsibility | Department | Key Permissions |
|---|---|---|---|---|
| 1 | **Super Admin** | Complete platform administration | Executive Leadership | `*` (Full Wildcard Access) |
| 2 | **Admin** | Business operations administration | Management | `crm.*`, `sales.*`, `inventory.*`, `procurement.*`, `engineering.*`, `fulfilment.*`, `finance.*`, `service.*`, `hr.*`, `ai.*`, `reports.*` |
| 3 | **Sales Manager** | Team quotas, quotation approvals, pipeline review | Sales & Business Dev | `crm.*`, `sales.*`, `customers.*`, `quotations.*`, `orders.read`, `reports.sales` |
| 4 | **Sales Executive** | Lead generation, quotation drafting, customer relations | Sales & Business Dev | `crm.read`, `crm.write`, `customers.read`, `customers.write`, `quotations.create`, `quotations.read` |
| 5 | **Marketing Manager** | Campaigns, marketing analytics, inbound inquiries | Marketing & Comms | `crm.read`, `campaigns.*`, `reports.marketing` |
| 6 | **Engineering Manager** | Engineering projects, BOM approval, drawings signoff | Automation Engineering | `engineering.*`, `projects.*`, `bom.*`, `quality.*`, `inventory.read` |
| 7 | **Engineering Employee**| PLC/VFD programming, panel assembly, test tasks | Automation Engineering | `engineering.read`, `projects.tasks`, `bom.read`, `quality.read` |
| 8 | **Procurement Manager** | Supplier onboarding, POs, requisitions, GRN review | Procurement & Supply | `procurement.*`, `suppliers.*`, `po.*`, `inventory.read` |
| 9 | **Delivery Manager** | Warehouses, dispatch planning, challans, POD | Fulfilment & Logistics | `fulfilment.*`, `inventory.*`, `delivery.*`, `orders.read` |
| 10| **Finance Manager** | Invoices, payments, credit/debit notes, collections | Finance & Accounts | `finance.*`, `invoices.*`, `payments.*`, `reports.finance` |
| 11| **HR Manager** | Employee directory, attendance, leaves, designations | Human Resources | `hr.*`, `employees.*`, `attendance.*`, `leaves.*` |
| 12| **Service Manager** | Service desk, AMC contracts, engineer scheduling | After-Sales Service | `service.*`, `tickets.*`, `amc.*`, `warranty.*` |
| 13| **Service Engineer** | Field commissioning, repair visits, customer signoff | After-Sales Service | `service.visits`, `tickets.read`, `tickets.update` |
| 14| **Employee** | Self-service attendance check-in/out, personal leaves | General Staff | `employee.self`, `attendance.self`, `leaves.self` |
| 15| **Customer** | External client portal, quotations, orders, tickets | External Partner | `portal.customer` (Strictly scoped to own `customer_id`) |

---

## 2. Security & Data Isolation Enforcement

1. **Customer Data Isolation**:
   - Customer accounts authenticated with the `Customer` role are bound to their specific `customer_id` directly in the database.
   - Any query to `/api/portal/*` strictly overrides any requested customer ID with `req.user.customerId`.
   - Customers cannot query, view, or alter records belonging to other customer accounts.
2. **Backend Enforcement**:
   - Permissions are enforced on the API layer via `authenticate`, `authorize(...)`, and `requirePermission(...)`.
   - Hidden UI buttons or frontend guards are never treated as the authoritative access control.
3. **Audit History**:
   - Crucial operations (Lead conversion, Quotation approval, Order status transitions, GRN stock receipts, Dispatch POD, Payment entries) record user IDs and timestamps into audit event streams.
