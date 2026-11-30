# TRIVECTOR 360 – ROLE-BASED ACCESS CONTROL (RBAC) AUDIT & TEST REPORT
**Platform**: Trivector 360 AI-Powered CRM + ERP  
**Standard**: Principle of Least Privilege (PoLP)  
**Total Verified Enterprise Roles**: 17  
**Date**: November 30, 2026  

---

## 1. Enterprise Roles & Credential Directory

Every enterprise role in Trivector 360 is configured with a dedicated user account, individual bcrypt password hash, and specific permission grants.

| Role Name | Test Account Email | Default Password | Linked Department | Accessible Modules | Restricted / Forbidden Modules |
|---|---|---|---|---|---|
| **Super Admin** | `admin@trivector.com` | `Admin@123` | Executive Management | All 15+ Modules, System Config, Roles | None (`*` wildcard permission) |
| **Admin** | `admin@trivector360.local` | `Tri@360Admin!` | Executive Leadership | Staff Management, Operations, ERP | System Root Database Config |
| **Sales Manager** | `amit.d@trivector.demo` | `Demo@360!` | Sales & BD | Leads & CRM, Customers, Quotations, Orders | Shop floor task execution, Codebase |
| **Sales Executive**| `priya.sales@trivector.demo`| `Sales@360Pass!` | Sales & BD | Assigned Leads, Quotations, Customer Directory | Managerial discounts, Financial ledger |
| **Marketing Manager** | `marketing@trivector.demo` | `Mktg@360Pass!` | Sales & BD | Leads & Inquiries, Campaign Analytics | Invoices & Payments, Engineering BOMs |
| **Engineering Mgr**| `siddharth.j@trivector.demo`| `Demo@360!` | Engineering | Engineering Projects, BOMs, QA Inspections, Spares Approval | Commercial pricing margins, CRM deals |
| **Engineer** | `kavitha.engg@trivector.demo`| `Engg@360Pass!` | Engineering | Engineering Tasks, Technical BOMs, Inspection entry | Commercial invoices, Executive BI |
| **Designer** | `designer@trivector.demo` | `Designer@360Pass!` | Engineering | CAD Drawings & Schematics, Project BOMs, Designer Studio | **Invoices & Payments (403)**, CRM Leads |
| **Worker** | `worker@trivector.demo` | `Worker@360Pass!` | Production & Assembly | Assigned Assembly Tasks, Shop Floor Checklists, Material Requisitions | **CRM Leads (403)**, **Invoices (403)**, Executive BI |
| **Procurement Mgr**| `karthik.procure@trivector360.local`| `Procure@360Pass!` | Supply Chain | Purchase Orders, GRNs, Vendor Directory, Material Requisitions | CRM Customer accounts, HR Records |
| **Delivery Mgr** | `delivery@trivector.demo` | `Delivery@360Pass!` | Logistics | Delivery Challans, Dispatch, E-way bills, POD | Commercial margins, BOM editing |
| **Finance Mgr** | `ananya.finance@trivector360.local`| `Finance@360Pass!` | Finance & Accounts | Invoices, Payments, Tax Ledgers, Credit Limits | CAD Drawings, Shop Floor Checklists |
| **HR Manager** | `hr@trivector.demo` | `HR@360Pass!` | Human Resources | Staff Management, Attendance, Onboarding Invitations | Engineering BOMs, PO Approvals |
| **Service Manager**| `vikram.service@trivector360.local`| `Service@360Pass!` | After-Sales & AMC | Service Tickets, Field Engineers, AMC Contracts | Commercial sales quotes, Invoicing |
| **Service Engineer**| `siddharth.field@trivector360.local`| `Field@360Pass!` | After-Sales & AMC | Assigned Service Calls, Resolution notes, Spares used | Executive analytics, Financial invoices |
| **Employee** | `employee@trivector.demo` | `Employee@360Pass!` | General Operations | Personal Attendance, Profile, Assigned tasks | Management modules, Financial data |
| **Customer** | `purchasing@tataadvanced.com`| `Customer@123` | Client Partner | Customer Portal, Own Orders, Quotes, Invoices | Internal enterprise records, other clients |

---

## 2. Granular Security Boundary Matrix

The table below documents negative security testing where unauthorized roles are intentionally tested against sensitive API endpoints:

| Tested Endpoint | Allowed Roles | Forbidden Roles Tested | Expected Status | Actual Status | Result |
|---|---|---|---|---|---|
| `GET /api/finance/invoices` | Super Admin, Admin, Finance Mgr, Sales Mgr | **Designer** (`designer@trivector.demo`) | 403 Forbidden | 403 Forbidden | ✅ PASS |
| `GET /api/finance/invoices` | Super Admin, Admin, Finance Mgr, Sales Mgr | **Worker** (`worker@trivector.demo`) | 403 Forbidden | 403 Forbidden | ✅ PASS |
| `GET /api/crm` | Super Admin, Admin, Sales Mgr, Sales Exec | **Worker** (`worker@trivector.demo`) | 403 Forbidden | 403 Forbidden | ✅ PASS |
| `GET /api/crm` | Super Admin, Admin, Sales Mgr, Sales Exec | **Designer** (`designer@trivector.demo`) | 403 Forbidden | 403 Forbidden | ✅ PASS |
| `POST /api/staff` | Super Admin, Admin, HR Manager | **Customer** (`purchasing@tataadvanced.com`) | 403 Forbidden | 403 Forbidden | ✅ PASS |
| `POST /api/engineering/:id/bom`| Super Admin, Admin, Eng Mgr, Engineer, Designer | **Customer** (`purchasing@tataadvanced.com`) | 403 Forbidden | 403 Forbidden | ✅ PASS |
| `PATCH /api/engineering/material-requests/:id`| Super Admin, Admin, Eng Mgr, Procurement Mgr | **Worker** (`worker@trivector.demo`) | 403 Forbidden | 403 Forbidden | ✅ PASS |

---

## 3. Customer Account Isolation

To prevent cross-tenant information disclosure:
1. When a JWT bearer token is decoded in `authenticate`, if `req.user.role === 'Customer'`, the user's corresponding `customerId` is automatically resolved from `customers WHERE user_id = $1`.
2. All customer queries (`/api/portal/orders`, `/api/portal/invoices`, `/api/portal/quotations`) enforce `WHERE customer_id = $1`.
3. Verified: Customer A (`Tata Advanced`) cannot query records belonging to Customer B (`Apex Auto`).
