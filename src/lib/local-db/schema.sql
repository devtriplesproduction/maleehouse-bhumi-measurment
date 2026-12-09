-- Auto-generated SQLite schema from supabase/migrations

CREATE TABLE IF NOT EXISTS "activity_logs" (
  "id" TEXT PRIMARY KEY,
  "project_id" TEXT,
  "user_id" TEXT,
  "action" TEXT,
  "details" TEXT DEFAULT '{}',
  "severity" TEXT DEFAULT 'info',
  "target_user_id" TEXT,
  "actor_email" TEXT,
  "created_at" TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS "announcements" (
  "id" TEXT PRIMARY KEY,
  "title" TEXT,
  "content" TEXT,
  "posted_by" TEXT,
  "target_roles" TEXT DEFAULT '{}',
  "created_at" TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS "attendance_logs" (
  "id" TEXT PRIMARY KEY,
  "employee_id" TEXT,
  "date" TEXT,
  "status" TEXT,
  "signal_type" TEXT,
  "finalized" INTEGER DEFAULT 0,
  "notes" TEXT,
  "locked_payroll_cycle_id" TEXT,
  "created_at" TEXT DEFAULT (datetime('now')),
  "updated_at" TEXT
);

CREATE TABLE IF NOT EXISTS "audit_logs" (
  "id" TEXT PRIMARY KEY,
  "user_id" TEXT,
  "user_name" TEXT,
  "user_role" TEXT,
  "action" TEXT,
  "module" TEXT,
  "entity_type" TEXT,
  "entity_id" TEXT,
  "description" TEXT,
  "old_value" TEXT,
  "new_value" TEXT,
  "metadata" TEXT,
  "ip_address" TEXT,
  "user_agent" TEXT,
  "created_at" TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS "bank_accounts" (
  "id" TEXT PRIMARY KEY,
  "bank_name" TEXT,
  "account_name" TEXT,
  "account_number" TEXT,
  "ifsc_code" TEXT,
  "branch_name" TEXT,
  "is_default" INTEGER,
  "created_at" TEXT DEFAULT (datetime('now')),
  "updated_at" TEXT DEFAULT (datetime('now')),
  "account_usage" TEXT DEFAULT 'operations',
  "opening_balance" REAL DEFAULT 0.00,
  "current_balance" REAL DEFAULT 0.00,
  "last_reconciled_at" TEXT,
  "last_reconciled_balance" REAL,
  "reconciliation_status" TEXT DEFAULT 'unreconciled',
  "constraint" TEXT,
  "reconciliation_review_status" TEXT DEFAULT 'normal'
);

CREATE TABLE IF NOT EXISTS "bank_reconciliations" (
  "id" TEXT PRIMARY KEY,
  "bank_id" TEXT,
  "statement_date" TEXT,
  "opening_balance" REAL,
  "erp_balance" REAL,
  "statement_balance" REAL,
  "difference" REAL,
  "transaction_count" INTEGER DEFAULT 0,
  "status" TEXT,
  "adjustment_amount" REAL DEFAULT 0,
  "adjustment_reason" TEXT,
  "reconciled_by" TEXT,
  "notes" TEXT,
  "created_at" TEXT DEFAULT (datetime('now')),
  "constraint" TEXT,
  "is_current" INTEGER DEFAULT 1,
  "review_status" TEXT DEFAULT 'normal',
  "review_trigger_type" TEXT,
  "review_trigger_date" TEXT,
  "review_triggered_by" TEXT,
  "review_triggered_at" TEXT,
  "superseded_at" TEXT,
  "superseded_by" TEXT
);

CREATE TABLE IF NOT EXISTS "cad_revisions" (
  "id" TEXT PRIMARY KEY,
  "project_id" TEXT,
  "submitted_by" TEXT,
  "revision_number" INTEGER DEFAULT 1,
  "title" TEXT,
  "description" TEXT DEFAULT '',
  "files" TEXT DEFAULT '[]',
  "status" TEXT DEFAULT 'pending_review',
  "reviewed_by" TEXT,
  "reviewed_at" TEXT,
  "review_notes" TEXT,
  "revision_type" TEXT DEFAULT 'prototype',
  "submitted_at" TEXT DEFAULT (datetime('now')),
  "updated_at" TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS "comments" (
  "id" TEXT PRIMARY KEY,
  "project_id" TEXT,
  "user_id" TEXT,
  "content" TEXT,
  "mentions" TEXT DEFAULT '{}',
  "created_at" TEXT DEFAULT (datetime('now')),
  "updated_at" TEXT DEFAULT (datetime('now')),
  "deleted_at" TEXT,
  "comment_type" TEXT DEFAULT 'general',
  "parent_comment_id" TEXT
);

CREATE TABLE IF NOT EXISTS "company_settings" (
  "id" TEXT PRIMARY KEY,
  "name" TEXT,
  "address" TEXT,
  "citystatezip" TEXT,
  "gstin" TEXT,
  "telephone" TEXT,
  "mobile" TEXT,
  "created_at" TEXT DEFAULT (datetime('now')),
  "updated_at" TEXT DEFAULT (datetime('now')),
  "bankname" TEXT,
  "accountname" TEXT,
  "accountnumber" TEXT,
  "ifsccode" TEXT,
  "branchname" TEXT,
  "upiid" TEXT,
  "email" TEXT DEFAULT 'info@maleehouse.com',
  "website" TEXT DEFAULT 'www.maleehouse.com'
);

CREATE TABLE IF NOT EXISTS "delivery_checklist" (
  "id" TEXT PRIMARY KEY,
  "project_id" TEXT,
  "qc_approved" INTEGER DEFAULT 0,
  "deliverables_uploaded" INTEGER DEFAULT 0,
  "client_acknowledged" INTEGER DEFAULT 0,
  "final_payment_cleared" INTEGER DEFAULT 0,
  "updated_at" TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS "employee_bank_details" (
  "id" TEXT PRIMARY KEY,
  "employee_id" TEXT,
  "bank_name" TEXT,
  "account_number" TEXT,
  "ifsc_code" TEXT,
  "status" TEXT,
  "is_active" INTEGER DEFAULT 0,
  "approved_by" TEXT,
  "created_at" TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS "employee_documents" (
  "id" TEXT PRIMARY KEY,
  "employee_id" TEXT,
  "category" TEXT,
  "file_url" TEXT,
  "uploaded_by" TEXT,
  "created_at" TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS "employee_financial_ledger" (
  "id" TEXT PRIMARY KEY,
  "employee_id" TEXT,
  "adjustment_type" TEXT,
  "adjustment_category" TEXT,
  "original_amount" REAL DEFAULT 0,
  "remaining_amount" REAL DEFAULT 0,
  "suggested_installment_amount" REAL,
  "effective_date" TEXT DEFAULT (date('now')),
  "description" TEXT,
  "status" TEXT DEFAULT 'pending',
  "created_by" TEXT,
  "updated_by" TEXT,
  "created_at" TEXT DEFAULT (datetime('now')),
  "updated_at" TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS "employee_statutory_details" (
  "id" TEXT PRIMARY KEY,
  "employee_id" TEXT,
  "pan_number" TEXT,
  "uan_number" TEXT,
  "status" TEXT,
  "is_active" INTEGER DEFAULT 0,
  "approved_by" TEXT,
  "created_at" TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS "eod_reports" (
  "id" TEXT PRIMARY KEY,
  "user_id" TEXT,
  "report_date" TEXT DEFAULT (date('now')),
  "content" TEXT,
  "impediments" TEXT,
  "created_at" TEXT DEFAULT (datetime('now')),
  "updated_at" TEXT DEFAULT (datetime('now')),
  "hours_spent" REAL DEFAULT 8.5,
  "status" TEXT DEFAULT 'pending',
  "adjusted_hours" REAL,
  "admin_note" TEXT
);

CREATE TABLE IF NOT EXISTS "error_logs" (
  "id" TEXT PRIMARY KEY,
  "message" TEXT,
  "stack_trace" TEXT,
  "module" TEXT,
  "severity" TEXT DEFAULT 'MEDIUM',
  "path" TEXT,
  "user_id" TEXT,
  "resolved" INTEGER DEFAULT 0,
  "metadata" TEXT DEFAULT '{}',
  "ip_address" TEXT,
  "user_agent" TEXT,
  "created_at" TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS "expenses" (
  "id" TEXT PRIMARY KEY,
  "project_id" TEXT,
  "category" TEXT,
  "description" TEXT,
  "amount" REAL,
  "expense_date" TEXT,
  "created_by" TEXT,
  "receipt_url" TEXT,
  "created_at" TEXT DEFAULT (datetime('now')),
  "updated_at" TEXT DEFAULT (datetime('now')),
  "bank_id" TEXT,
  "status" TEXT DEFAULT 'pending'
);

CREATE TABLE IF NOT EXISTS "field_reports" (
  "id" TEXT PRIMARY KEY,
  "project_id" TEXT,
  "submitted_by" TEXT,
  "report_type" TEXT DEFAULT 'progress',
  "report_date" TEXT DEFAULT (date('now')),
  "content" TEXT,
  "issues_identified" TEXT,
  "attachments" TEXT DEFAULT '[]',
  "status" TEXT DEFAULT 'submitted',
  "acknowledged_by" TEXT,
  "acknowledged_at" TEXT,
  "location_lat" REAL,
  "location_lng" REAL,
  "created_at" TEXT DEFAULT (datetime('now')),
  "updated_at" TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS "files" (
  "id" TEXT PRIMARY KEY,
  "project_id" TEXT,
  "file_name" TEXT,
  "file_url" TEXT,
  "category" TEXT,
  "file_size_bytes" INTEGER,
  "mime_type" TEXT,
  "uploaded_by" TEXT,
  "uploaded_at" TEXT DEFAULT (datetime('now')),
  "deleted_at" TEXT
);

CREATE TABLE IF NOT EXISTS "fund_allocations" (
  "id" TEXT PRIMARY KEY,
  "project_id" TEXT,
  "bank_account_id" TEXT,
  "service_divide" TEXT,
  "day" REAL DEFAULT 1,
  "amount" REAL DEFAULT 0,
  "remark" TEXT,
  "created_at" TEXT DEFAULT (datetime('now')),
  "updated_at" TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS "holidays" (
  "id" TEXT PRIMARY KEY,
  "date" TEXT,
  "name" TEXT,
  "is_optional" INTEGER DEFAULT 0,
  "created_at" TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS "invoices" (
  "id" TEXT PRIMARY KEY,
  "project_id" TEXT,
  "invoice_number" TEXT,
  "amount" REAL,
  "gst_rate" REAL DEFAULT 18,
  "gst_amount" REAL DEFAULT 0,
  "total_amount" REAL,
  "status" TEXT DEFAULT 'sent',
  "milestone_id" TEXT,
  "visit_id" TEXT,
  "due_date" TEXT,
  "notes" TEXT DEFAULT '',
  "created_by" TEXT,
  "created_at" TEXT DEFAULT (datetime('now')),
  "updated_at" TEXT DEFAULT (datetime('now')),
  "bank_id" TEXT
);

CREATE TABLE IF NOT EXISTS "issues" (
  "id" TEXT PRIMARY KEY,
  "project_id" TEXT,
  "title" TEXT,
  "description" TEXT,
  "severity" TEXT DEFAULT 'medium',
  "status" TEXT DEFAULT 'open',
  "reported_by" TEXT,
  "assigned_to" TEXT,
  "resolved_at" TEXT,
  "created_at" TEXT DEFAULT (datetime('now')),
  "updated_at" TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS "leaves" (
  "id" TEXT PRIMARY KEY,
  "user_id" TEXT,
  "start_date" TEXT,
  "end_date" TEXT,
  "leave_type" TEXT DEFAULT 'casual',
  "reason" TEXT,
  "status" TEXT DEFAULT 'pending',
  "approved_by" TEXT,
  "approved_at" TEXT,
  "rejection_reason" TEXT,
  "created_at" TEXT DEFAULT (datetime('now')),
  "updated_at" TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS "material_requests" (
  "id" TEXT PRIMARY KEY,
  "project_id" TEXT,
  "requested_by" TEXT,
  "item_name" TEXT,
  "quantity" REAL,
  "status" TEXT DEFAULT 'requested',
  "notes" TEXT,
  "created_at" TEXT DEFAULT (datetime('now')),
  "constraint" TEXT,
  "assigned_to" TEXT,
  "assigned_by" TEXT,
  "submitted_at" TEXT,
  "submitted_by" TEXT,
  "responsible_person" TEXT,
  "responsible_person_name" TEXT,
  "lost_reason" TEXT,
  "lost_reported_at" TEXT,
  "lost_reported_by" TEXT,
  "resolution_notes" TEXT,
  "resolution_status" TEXT DEFAULT 'unresolved'
);

CREATE TABLE IF NOT EXISTS "notifications" (
  "id" TEXT PRIMARY KEY,
  "user_id" TEXT,
  "title" TEXT,
  "message" TEXT,
  "type" TEXT DEFAULT 'system',
  "is_read" INTEGER DEFAULT 0,
  "related_project_id" TEXT,
  "created_at" TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS "payments" (
  "id" TEXT PRIMARY KEY,
  "project_id" TEXT,
  "invoice_id" TEXT,
  "amount" REAL,
  "payment_method" TEXT DEFAULT 'bank_transfer',
  "transaction_id" TEXT,
  "receipt_url" TEXT,
  "status" TEXT DEFAULT 'pending',
  "verified_by" TEXT,
  "verified_at" TEXT,
  "rejection_reason" TEXT,
  "created_at" TEXT DEFAULT (datetime('now')),
  "updated_at" TEXT DEFAULT (datetime('now')),
  "bank_id" TEXT,
  "payment_date" TEXT
);

CREATE TABLE IF NOT EXISTS "payroll_adjustment_applications" (
  "id" TEXT PRIMARY KEY,
  "ledger_id" TEXT,
  "cycle_id" TEXT,
  "applied_amount" REAL DEFAULT 0,
  "status" TEXT DEFAULT 'draft',
  "applied_at" TEXT,
  "applied_by" TEXT,
  "created_at" TEXT DEFAULT (datetime('now')),
  "updated_at" TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS "payroll_audit_logs" (
  "id" TEXT PRIMARY KEY,
  "cycle_id" TEXT,
  "batch_number" TEXT,
  "user_id" TEXT,
  "action_type" TEXT,
  "previous_state" TEXT,
  "new_state" TEXT,
  "notes" TEXT,
  "action_source" TEXT,
  "ip_address" TEXT,
  "user_agent" TEXT,
  "created_at" TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS "payroll_cycles" (
  "id" TEXT PRIMARY KEY,
  "month" INTEGER,
  "year" INTEGER,
  "status" TEXT DEFAULT 'draft',
  "locked_by" TEXT,
  "locked_at" TEXT,
  "created_at" TEXT DEFAULT (datetime('now')),
  "bank_id" TEXT,
  "constraint" TEXT,
  "batch_number" TEXT,
  "slip_status" TEXT DEFAULT 'none',
  "payment_status" TEXT DEFAULT 'unpaid',
  "total_employees" INTEGER,
  "gross_payroll" REAL,
  "total_additions" REAL,
  "total_deductions" REAL,
  "total_absent_deduction" REAL,
  "net_payroll" REAL,
  "checklist_attendance" INTEGER DEFAULT 0,
  "checklist_advances" INTEGER DEFAULT 0,
  "checklist_bonuses" INTEGER DEFAULT 0,
  "checklist_deductions" INTEGER DEFAULT 0,
  "checklist_net_payroll" INTEGER DEFAULT 0,
  "checklist_verified_by" TEXT,
  "checklist_verified_at" TEXT,
  "draft_created_at" TEXT DEFAULT (datetime('now')),
  "draft_created_by" TEXT,
  "last_draft_saved_by" TEXT,
  "submitted_to_accounts_by" TEXT,
  "submitted_at" TEXT,
  "slips_generated_at" TEXT,
  "slips_released_at" TEXT,
  "paid_at" TEXT
);

CREATE TABLE IF NOT EXISTS "payroll_payments" (
  "id" TEXT PRIMARY KEY,
  "payroll_cycle_id" TEXT,
  "bank_id" TEXT,
  "payment_date" TEXT,
  "payment_method" TEXT,
  "payment_reference" TEXT,
  "payment_currency" TEXT DEFAULT 'INR',
  "payment_total_amount" REAL,
  "payment_notes" TEXT,
  "paid_by" TEXT,
  "created_at" TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS "payroll_slip_runs" (
  "id" TEXT PRIMARY KEY,
  "payroll_cycle_id" TEXT,
  "status" TEXT DEFAULT 'generated',
  "employee_count" INTEGER DEFAULT 0,
  "generated_count" INTEGER DEFAULT 0,
  "failed_count" INTEGER DEFAULT 0,
  "generated_by" TEXT,
  "generated_at" TEXT DEFAULT (datetime('now')),
  "released_by" TEXT,
  "released_at" TEXT
);

CREATE TABLE IF NOT EXISTS "payroll_snapshots" (
  "id" TEXT PRIMARY KEY,
  "cycle_id" TEXT,
  "employee_id" TEXT,
  "employee_name" TEXT,
  "employee_id_external" TEXT,
  "department" TEXT,
  "designation" TEXT,
  "base_salary" REAL,
  "days_present" INTEGER,
  "days_field" INTEGER,
  "days_paid_leave" INTEGER,
  "days_unpaid_leave" INTEGER,
  "days_absent" INTEGER,
  "net_payable" REAL,
  "calculated_at" TEXT DEFAULT (datetime('now')),
  "basic_salary" REAL DEFAULT 0,
  "hra" REAL DEFAULT 0,
  "allowance" REAL DEFAULT 0,
  "bonus" REAL DEFAULT 0,
  "gross_salary" REAL DEFAULT 0,
  "pf" REAL DEFAULT 0,
  "esi" REAL DEFAULT 0,
  "professional_tax" REAL DEFAULT 0,
  "income_tax" REAL DEFAULT 0,
  "other_deductions" REAL DEFAULT 0,
  "total_deductions" REAL DEFAULT 0,
  "net_salary" REAL DEFAULT 0,
  "is_reviewed" INTEGER DEFAULT 0,
  "damage_recovery" REAL DEFAULT 0,
  "salary_advance_recovery" REAL DEFAULT 0,
  "remarks" TEXT,
  "overtime_hours" REAL DEFAULT 0,
  "overtime_pay" REAL DEFAULT 0,
  "joining_date" TEXT,
  "bank_name" TEXT,
  "bank_account_number" TEXT,
  "bank_ifsc" TEXT,
  "pan_number" TEXT,
  "uan_number" TEXT
);

CREATE TABLE IF NOT EXISTS "performance_metrics" (
  "id" TEXT PRIMARY KEY,
  "path" TEXT,
  "method" TEXT,
  "duration_ms" INTEGER,
  "status_code" INTEGER,
  "user_id" TEXT,
  "created_at" TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS "print_document_types" (
  "id" TEXT PRIMARY KEY,
  "name" TEXT,
  "description" TEXT,
  "base_price" REAL DEFAULT 0,
  "suggested_paper" TEXT DEFAULT 'A4',
  "suggested_print_type" TEXT DEFAULT 'bw',
  "created_at" TEXT DEFAULT (datetime('now')),
  "updated_at" TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS "print_jobs" (
  "id" TEXT PRIMARY KEY,
  "client_name" TEXT,
  "client_phone" TEXT,
  "project_id" TEXT,
  "file_id" TEXT,
  "file_name" TEXT,
  "file_url" TEXT,
  "copies" INTEGER DEFAULT 1,
  "paper_size" TEXT DEFAULT 'A4',
  "print_type" TEXT DEFAULT 'bw',
  "amount" REAL,
  "notes" TEXT,
  "status" TEXT DEFAULT 'draft',
  "payment_id" TEXT,
  "receipt_number" TEXT,
  "created_by" TEXT,
  "printed_by" TEXT,
  "printed_at" TEXT,
  "created_at" TEXT DEFAULT (datetime('now')),
  "updated_at" TEXT DEFAULT (datetime('now')),
  "doc_type" TEXT
);

CREATE TABLE IF NOT EXISTS "profiles" (
  "id" TEXT PRIMARY KEY,
  "email" TEXT,
  "role" TEXT DEFAULT 'employee',
  "first_name" TEXT,
  "last_name" TEXT,
  "phone_number" TEXT,
  "dob" TEXT,
  "gender" TEXT,
  "personal_email" TEXT,
  "emergency_contact" TEXT,
  "profile_photo" TEXT,
  "address" TEXT,
  "employee_id" TEXT,
  "department" TEXT,
  "designation" TEXT,
  "joining_date" TEXT,
  "employment_type" TEXT DEFAULT 'full-time',
  "salary" REAL DEFAULT 0,
  "experience" INTEGER DEFAULT 0,
  "location" TEXT DEFAULT 'office',
  "status" TEXT DEFAULT 'invited',
  "is_active" INTEGER DEFAULT 1,
  "branch" TEXT DEFAULT 'Malee House HQ',
  "office_location" TEXT DEFAULT 'Singapore',
  "operational_zone" TEXT DEFAULT 'Central Business District',
  "reporting_manager_id" TEXT,
  "department_head_id" TEXT,
  "escalation_chain" TEXT DEFAULT '{}',
  "approval_authority" INTEGER DEFAULT 0,
  "force_password_reset" INTEGER DEFAULT 0,
  "temp_password_expires_at" TEXT,
  "documents" TEXT DEFAULT '[]',
  "created_at" TEXT DEFAULT (datetime('now')),
  "updated_at" TEXT,
  "deleted_at" TEXT,
  "password_hash" TEXT
);

CREATE TABLE IF NOT EXISTS "project_accounts_owners" (
  "id" TEXT PRIMARY KEY,
  "project_id" TEXT,
  "accountant_id" TEXT,
  "assigned_at" TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS "project_assignments" (
  "id" TEXT PRIMARY KEY,
  "project_id" TEXT,
  "user_id" TEXT,
  "role" TEXT,
  "assigned_by" TEXT,
  "assigned_at" TEXT DEFAULT (datetime('now')),
  "removed_at" TEXT
);

CREATE TABLE IF NOT EXISTS "project_budget_items" (
  "id" TEXT PRIMARY KEY,
  "project_id" TEXT,
  "section" TEXT,
  "particulars" TEXT,
  "qty" REAL DEFAULT 1,
  "rate" REAL DEFAULT 0,
  "days" REAL DEFAULT 1,
  "amount" REAL DEFAULT 0,
  "created_at" TEXT DEFAULT (datetime('now')),
  "updated_at" TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS "project_finances" (
  "id" TEXT PRIMARY KEY,
  "project_id" TEXT,
  "total_quoted_amount" REAL DEFAULT 0,
  "total_invoiced_amount" REAL DEFAULT 0,
  "total_paid_amount" REAL DEFAULT 0,
  "currency" TEXT DEFAULT 'INR',
  "updated_at" TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS "project_milestones" (
  "id" TEXT PRIMARY KEY,
  "project_id" TEXT,
  "title" TEXT,
  "description" TEXT DEFAULT '',
  "amount" REAL DEFAULT 0,
  "due_date" TEXT,
  "linked_stage" TEXT,
  "is_activation_gate" INTEGER DEFAULT 0,
  "status" TEXT DEFAULT 'pending',
  "is_compulsory" INTEGER DEFAULT 0,
  "sort_order" INTEGER DEFAULT 0,
  "created_at" TEXT DEFAULT (datetime('now')),
  "updated_at" TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS "project_visits" (
  "id" TEXT PRIMARY KEY,
  "project_id" TEXT,
  "scheduled_date" TEXT,
  "purpose" TEXT,
  "notes" TEXT,
  "assigned_team" TEXT DEFAULT '{}',
  "status" TEXT DEFAULT 'scheduled',
  "completed_date" TEXT,
  "report_id" TEXT,
  "is_billable" INTEGER DEFAULT 0,
  "visit_cost" REAL DEFAULT 0,
  "created_at" TEXT DEFAULT (datetime('now')),
  "updated_at" TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS "projects" (
  "id" TEXT PRIMARY KEY,
  "name" TEXT,
  "client_name" TEXT,
  "client_contact" TEXT,
  "client_address" TEXT,
  "site_type" TEXT,
  "site_coordinates" TEXT,
  "services" TEXT DEFAULT '{}',
  "survey_requirements" TEXT,
  "description" TEXT,
  "status" TEXT DEFAULT 'lead',
  "priority" TEXT DEFAULT 'medium',
  "requirement_checklist" TEXT DEFAULT '{
    "timeline_confirmed": false,
    "budget_discussed": false,
    "site_images_received": false,
    "client_requirements_verified": false,
    "measurements_confirmed": false,
    "satbara_uploaded": false
  }',
  "target_completion_date" TEXT,
  "follow_up_date" TEXT,
  "is_frozen" INTEGER DEFAULT 0,
  "freeze_reason" TEXT,
  "frozen_at" TEXT,
  "frozen_by" TEXT,
  "bypass_active" INTEGER DEFAULT 0,
  "satisfaction_score" INTEGER,
  "archival_note" TEXT,
  "created_by" TEXT,
  "created_at" TEXT DEFAULT (datetime('now')),
  "updated_at" TEXT DEFAULT (datetime('now')),
  "deleted_at" TEXT,
  "budget" REAL DEFAULT 0,
  "dispatch_override_requested" INTEGER DEFAULT 0,
  "dispatch_override_approved" INTEGER DEFAULT 0,
  "gst_number" TEXT,
  "deadline" TEXT,
  "workflow_type" TEXT
);

CREATE TABLE IF NOT EXISTS "public_share_tokens" (
  "token" TEXT PRIMARY KEY,
  "resource_type" TEXT,
  "resource_id" TEXT,
  "expires_at" TEXT,
  "created_by" TEXT,
  "created_at" TEXT DEFAULT (datetime('now')),
  "revoked_at" TEXT
);

CREATE TABLE IF NOT EXISTS "quotation_templates" (
  "id" TEXT PRIMARY KEY,
  "name" TEXT,
  "category" TEXT,
  "is_default" INTEGER,
  "clauses" TEXT DEFAULT '[]',
  "created_by" TEXT,
  "created_at" TEXT DEFAULT (datetime('now')),
  "updated_at" TEXT
);

CREATE TABLE IF NOT EXISTS "quotation_versions" (
  "id" TEXT PRIMARY KEY,
  "quotation_id" TEXT,
  "version_number" INTEGER,
  "items" TEXT DEFAULT '[]',
  "subtotal" REAL DEFAULT 0,
  "discount_pct" REAL DEFAULT 0,
  "discount_amount" REAL DEFAULT 0,
  "gst_rate" REAL DEFAULT 18,
  "gst_amount" REAL DEFAULT 0,
  "total_amount" REAL DEFAULT 0,
  "notes" TEXT DEFAULT '',
  "terms" TEXT DEFAULT '',
  "internal_notes" TEXT DEFAULT '',
  "status" TEXT DEFAULT 'Draft',
  "revision_reason" TEXT,
  "created_by" TEXT,
  "created_at" TEXT DEFAULT (datetime('now')),
  "clauses" TEXT DEFAULT '[]'
);

CREATE TABLE IF NOT EXISTS "quotations" (
  "id" TEXT PRIMARY KEY,
  "project_id" TEXT,
  "quotation_number" TEXT,
  "client_token" TEXT,
  "client_details" TEXT,
  "items" TEXT DEFAULT '[]',
  "subtotal" REAL DEFAULT 0,
  "discount_pct" REAL DEFAULT 0,
  "discount_amount" REAL DEFAULT 0,
  "gst_rate" REAL DEFAULT 18,
  "gst_amount" REAL DEFAULT 0,
  "total_amount" REAL DEFAULT 0,
  "notes" TEXT DEFAULT '',
  "terms" TEXT DEFAULT '',
  "internal_notes" TEXT DEFAULT '',
  "status" TEXT DEFAULT 'Draft',
  "current_version" INTEGER DEFAULT 1,
  "rejection_category" TEXT,
  "rejection_reason" TEXT,
  "client_viewed_at" TEXT,
  "client_approved_at" TEXT,
  "client_approver_phone" TEXT,
  "created_by" TEXT,
  "created_at" TEXT DEFAULT (datetime('now')),
  "updated_at" TEXT DEFAULT (datetime('now')),
  "clauses" TEXT DEFAULT '[]',
  "bank_id" TEXT,
  "assigned_to" TEXT
);

CREATE TABLE IF NOT EXISTS "rate_limits" (
  "key" TEXT PRIMARY KEY,
  "count" INTEGER DEFAULT 1,
  "reset_at" TEXT
);

CREATE TABLE IF NOT EXISTS "salary_increments" (
  "id" TEXT PRIMARY KEY,
  "employee_id" TEXT,
  "previous_salary" REAL,
  "new_salary" REAL,
  "increment_amount" REAL,
  "increment_percentage" REAL,
  "effective_date" TEXT,
  "created_at" TEXT DEFAULT (datetime('now')),
  "created_by" TEXT
);

CREATE TABLE IF NOT EXISTS "salary_slips" (
  "id" TEXT PRIMARY KEY,
  "employee_id" TEXT,
  "cycle_id" TEXT,
  "snapshot_id" TEXT,
  "pdf_url" TEXT,
  "generated_at" TEXT DEFAULT (datetime('now')),
  "generated_by" TEXT,
  "emailed" INTEGER DEFAULT 0,
  "shared" INTEGER DEFAULT 0,
  "status" TEXT DEFAULT 'generated',
  "constraint" TEXT,
  "last_viewed_at" TEXT,
  "last_downloaded_at" TEXT,
  "download_count" INTEGER DEFAULT 0,
  "emailed_at" TEXT,
  "emailed_by" TEXT,
  "shared_at" TEXT,
  "updated_at" TEXT DEFAULT (datetime('now')),
  "in_app_notified_at" TEXT,
  "notification_status" TEXT DEFAULT 'Pending'
);

CREATE TABLE IF NOT EXISTS "security_audit_logs" (
  "id" TEXT PRIMARY KEY,
  "user_id" TEXT,
  "role" TEXT,
  "module" TEXT,
  "action" TEXT,
  "route" TEXT,
  "http_method" TEXT,
  "status_code" INTEGER,
  "reason" TEXT,
  "ip_address" TEXT,
  "user_agent" TEXT,
  "created_at" TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS "sops" (
  "id" TEXT PRIMARY KEY DEFAULT (datetime('now')),
  "title" TEXT,
  "category" TEXT,
  "content" TEXT,
  "version" TEXT DEFAULT '1.0',
  "is_active" INTEGER DEFAULT 1,
  "created_by" TEXT,
  "created_at" TEXT DEFAULT (datetime('now')),
  "updated_at" TEXT,
  "target_role" TEXT
);

CREATE TABLE IF NOT EXISTS "system_settings" (
  "key" TEXT PRIMARY KEY,
  "value" TEXT,
  "created_at" TEXT DEFAULT (datetime('now')),
  "updated_at" TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS "tasks" (
  "id" TEXT PRIMARY KEY,
  "project_id" TEXT,
  "title" TEXT,
  "description" TEXT,
  "stage" TEXT,
  "assigned_to" TEXT,
  "assigned_by" TEXT,
  "status" TEXT DEFAULT 'pending',
  "priority" TEXT DEFAULT 'medium',
  "due_date" TEXT,
  "completed_at" TEXT,
  "created_at" TEXT DEFAULT (datetime('now')),
  "updated_at" TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS "workflow_history" (
  "id" TEXT PRIMARY KEY,
  "project_id" TEXT,
  "from_stage" TEXT,
  "to_stage" TEXT,
  "comment" TEXT,
  "changed_by" TEXT,
  "created_at" TEXT DEFAULT (datetime('now'))
);

