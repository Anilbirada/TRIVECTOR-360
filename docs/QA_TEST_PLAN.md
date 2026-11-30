# TRIVECTOR 360 – ENTERPRISE QA MASTER TEST PLAN
**System**: Trivector 360 AI-Powered CRM + ERP for Industrial Automation  
**Company**: Trivector Solutions (Bangalore & Pune, India)  
**Version**: 2.0.0-PROD  
**Target Environment**: PostgreSQL 16, Node.js/Express, React 18/Vite  
**Date**: November 30, 2026  

---

## 1. Executive Summary & Quality Objectives

This Master Test Plan establishes the enterprise quality assurance standards, verification methodologies, and validation criteria for Trivector 360. As a production-grade industrial CRM + ERP, the platform orchestrates mission-critical business transactions including VFD/PLC engineered sales quotations, multi-level Bills of Materials (BOMs), purchase orders, shop floor assembly, delivery challans, GST tax invoicing, customer support, and AI-powered industrial intelligence.

The primary objective of this validation cycle is to ensure zero critical defects, verified database persistence, strict Role-Based Access Control (RBAC) boundaries across all 17 enterprise roles (including newly integrated Designer and Worker workstations), grounded AI Copilot RAG citations, prompt injection defense, and reliable end-to-end functionality.

---

## 2. Test Scope & Module Coverage Matrix

| Module Name | Backend Router | Database Tables | Target Roles | Critical Workflows Tested |
|---|---|---|---|---|
| **Authentication & IAM** | `/api/auth` | `users`, `roles`, `password_resets` | All 17 Roles | JWT issuance, bcrypt hashing, individual credentials, account deactivation guard |
| **Staff & HRMS** | `/api/staff`, `/api/departments`, `/api/designations`, `/api/invitations` | `employees`, `departments`, `designations`, `invitations` | Super Admin, Admin, HR Manager | EMP code generation, department/designation mapping, reporting hierarchy, cryptographic token onboarding, soft archive |
| **CRM & Pipeline** | `/api/crm`, `/api/leads` | `leads`, `lead_activities` | Sales Mgr, Sales Exec, Marketing Mgr | Lead qualification, deal staging, conversion to Customer account, pipeline analytics |
| **Customer Master** | `/api/customers`, `/api/portal` | `customers`, `customer_contacts` | Super Admin, Sales, Customer | GSTIN validation, commercial credit limits, client portal statement isolation |
| **Quotations & Sales** | `/api/quotations`, `/api/orders` | `quotations`, `quotation_items`, `orders`, `order_items` | Sales Mgr, Sales Exec, Customer | 18% GST line item calculations, quote-to-order conversion, order audit history |
| **Supply & Inventory** | `/api/inventory`, `/api/products` | `products`, `stock_ledger`, `warehouses` | Procurement Mgr, Worker, Admin | Stock movements, reorder level alerts, HSN/SAC code tracking, SKU registry |
| **Procurement & POs** | `/api/procurement` | `purchase_orders`, `po_items`, `goods_receipt_notes` | Procurement Mgr, Finance Mgr | PO dispatch to vendors, 3-way matching, GRN stock intake posting |
| **Engineering & BOM** | `/api/engineering` | `projects`, `project_boms`, `project_tasks`, `project_documents`, `material_requests` | Eng Mgr, Engineer, Designer, Worker | Multi-level BOM creation, CAD drawing revisions (R0->R2), worker task checklists, shop floor material requisitions |
| **Delivery & Fulfilment**| `/api/fulfilment` | `delivery_challans`, `challan_items` | Delivery Mgr, Admin | E-way bill generation, serial tracking, digital Proof of Delivery (POD) signing |
| **Finance & Invoicing** | `/api/finance`, `/api/invoices` | `invoices`, `invoice_items`, `payment_records` | Finance Mgr, Super Admin, Customer | GST compliant tax invoices, partial payment allocation, customer ledger reconciliation |
| **After-Sales AMC** | `/api/service` | `service_tickets`, `amc_contracts` | Service Mgr, Service Engineer, Customer | SLA tracking, emergency breakdown dispatches, preventive maintenance schedules |
| **AI Copilot & BI** | `/api/ai` | `ai_documents`, `ai_document_chunks`, `ai_query_logs` | All authorized roles | RAG retrieval for technical manuals, role-aware BI data queries, prompt injection defense |

---

## 3. Test Methodology & Execution Layers

1. **Automated API Integration & RBAC Tests (`server/tests/qa_complete.test.js`)**:
   - 30 comprehensive assertion test cases executing directly against live Express REST APIs and PostgreSQL 16.
   - Evaluates authentication for all 17 enterprise roles.
   - Proves negative security boundaries (HTTP 403 Forbidden on unauthorized data access).
2. **Core ERP Regression Test Suite (`server/tests/enterprise.test.js`)**:
   - 20 transaction workflow tests covering the entire lead-to-cash and procure-to-pay lifecycles.
3. **Staff Management Lifecycle Test Suite (`server/tests/staff.test.js`)**:
   - 19 end-to-end employee lifecycle tests (creation, validation, circular manager defense, token invitations, soft deletion).
4. **Visual & Interactive Browser Verification**:
   - Validation of Responsive Layouts (Desktop 1920x1080, Tablet 768x1024, Mobile 375x667).
   - Validation of 3D Flip Card authentication, Quick 1-Click Login pills, interactive Worker checklists, and CAD Designer revision uploads.
5. **Security & Prompt Injection Audits**:
   - Rigorous penetration testing against secret exfiltration, prompt leaks, and system prompt override attempts.

---

## 4. Acceptance Criteria

- **100% Pass Rate** on all automated test suites (`test:qa`, `test:enterprise`, `test:staff`).
- Zero critical, high, or medium severity defects outstanding in the defect register.
- Production build compilation (`vite build`) completes with zero errors.
- Strict isolation of customer records and financial profitability metrics from non-authorized roles.
- Grounded citations returned on all industrial manual AI queries.
