import crypto from 'crypto';
import { queryAll, queryOne, executeSql, getDb, persistDb } from './sqlite';

export async function callLocalRpc(fnName: string, args: Record<string, any> = {}): Promise<{ data: any; error: any }> {
  try {
    switch (fnName) {
      case 'check_rate_limit':
        return { data: true, error: null };

      case 'get_next_project_id': {
        const year = new Date().getFullYear();
        const rows = await queryAll<{ id: string }>('SELECT id FROM "projects" WHERE id LIKE ?', [`PRJ-${year}-%`]);
        let max = 0;
        for (const r of rows) {
          const m = String(r.id).match(/PRJ-\d{4}-(\d+)/);
          if (m) max = Math.max(max, parseInt(m[1], 10));
        }
        return { data: `PRJ-${year}-${String(max + 1).padStart(3, '0')}`, error: null };
      }

      case 'generate_system_notification': {
        const id = crypto.randomUUID();
        const now = new Date().toISOString();
        await executeSql(
          `INSERT INTO "notifications" ("id", "user_id", "title", "message", "type", "is_read", "related_project_id", "created_at")
           VALUES (?, ?, ?, ?, ?, 0, ?, ?)`,
          [
            id,
            args.p_user_id || args.user_id,
            args.p_title || args.title || 'Notification',
            args.p_message || args.message || '',
            args.p_type || args.type || 'system',
            args.p_related_project_id || args.related_project_id || null,
            now,
          ]
        );
        return { data: id, error: null };
      }

      case 'generate_system_notifications_batch': {
        const userIds: string[] = args.p_user_ids || args.user_ids || [];
        const db = await getDb();
        const now = new Date().toISOString();
        for (const uid of userIds) {
          db.run(
            `INSERT INTO "notifications" ("id", "user_id", "title", "message", "type", "is_read", "related_project_id", "created_at")
             VALUES (?, ?, ?, ?, ?, 0, ?, ?)`,
            [
              crypto.randomUUID(),
              uid,
              args.p_title || args.title || 'Notification',
              args.p_message || args.message || '',
              args.p_type || args.type || 'system',
              args.p_related_project_id || args.related_project_id || null,
              now,
            ]
          );
        }
        persistDb();
        return { data: userIds.length, error: null };
      }

      case 'transition_project_stage': {
        const projectId = args.p_project_id || args.project_id;
        const toStage = args.p_to_stage || args.to_stage;
        const comment = args.p_comment || args.comment || null;
        const changedBy = args.p_changed_by || args.changed_by || null;
        const proj = await queryOne<{ status: string }>('SELECT status FROM "projects" WHERE id = ?', [projectId]);
        if (!proj) return { data: null, error: { message: 'Project not found' } };
        const now = new Date().toISOString();
        await executeSql('UPDATE "projects" SET "status" = ?, "updated_at" = ? WHERE id = ?', [toStage, now, projectId]);
        await executeSql(
          `INSERT INTO "workflow_history" ("id", "project_id", "from_stage", "to_stage", "comment", "changed_by", "created_at")
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [crypto.randomUUID(), projectId, proj.status, toStage, comment, changedBy, now]
        );
        return { data: { success: true, from_stage: proj.status, to_stage: toStage }, error: null };
      }

      case 'create_public_share_token': {
        const token = crypto.randomBytes(24).toString('hex');
        const id = crypto.randomUUID();
        const now = new Date().toISOString();
        await executeSql(
          `INSERT INTO "public_share_tokens" ("id", "token", "resource_type", "resource_id", "created_by", "created_at")
           VALUES (?, ?, ?, ?, ?, ?)`,
          [id, token, args.p_resource_type || args.resource_type, args.p_resource_id || args.resource_id, args.p_created_by || null, now]
        );
        return { data: token, error: null };
      }

      case 'resolve_public_share_token': {
        const row = await queryOne('SELECT * FROM "public_share_tokens" WHERE "token" = ?', [args.p_token || args.token]);
        return { data: row, error: null };
      }

      case 'delete_invoice_transactionally': {
        const invoiceId = args.p_invoice_id || args.invoice_id;
        const inv = await queryOne<{ milestone_id: string | null }>('SELECT milestone_id FROM "invoices" WHERE id = ?', [invoiceId]);
        if (inv?.milestone_id) {
          await executeSql('UPDATE "project_milestones" SET "status" = ? WHERE id = ?', ['pending', inv.milestone_id]);
        }
        await executeSql('DELETE FROM "invoices" WHERE id = ?', [invoiceId]);
        return { data: true, error: null };
      }

      case 'get_admin_dashboard_kpis': {
        const projects = await queryAll<{ status: string; deleted_at: string | null }>('SELECT status, deleted_at FROM "projects"');
        const activeProjects = projects.filter((p) => !p.deleted_at && p.status !== 'archived' && p.status !== 'completed').length;
        const completedProjects = projects.filter((p) => !p.deleted_at && p.status === 'completed').length;
        const employees = await queryOne<{ cnt: number }>('SELECT COUNT(*) as cnt FROM "profiles" WHERE is_active = 1');
        const invoices = await queryAll<{ total_amount: number; status: string }>('SELECT total_amount, status FROM "invoices"');
        const totalInvoiced = invoices.reduce((s, i) => s + Number(i.total_amount || 0), 0);
        const payments = await queryAll<{ amount: number; status: string }>('SELECT amount, status FROM "payments" WHERE status = ?', ['verified']);
        const totalCollected = payments.reduce((s, p) => s + Number(p.amount || 0), 0);
        return {
          data: {
            active_projects: activeProjects,
            completed_projects: completedProjects,
            total_projects: projects.filter((p) => !p.deleted_at).length,
            active_employees: Number(employees?.cnt || 0),
            total_invoiced: totalInvoiced,
            total_collected: totalCollected,
          },
          error: null,
        };
      }

      case 'get_billing_workspace_summary':
      case 'get_financial_overview_summary': {
        const invoices = await queryAll<any>('SELECT * FROM "invoices"');
        const payments = await queryAll<any>('SELECT * FROM "payments"');
        const expenses = await queryAll<any>('SELECT * FROM "expenses"');
        const totalInvoiced = invoices.reduce((s, i) => s + Number(i.total_amount || 0), 0);
        const totalPaid = payments.filter((p) => p.status === 'verified').reduce((s, p) => s + Number(p.amount || 0), 0);
        const totalExpenses = expenses.reduce((s, e) => s + Number(e.amount || 0), 0);
        return {
          data: {
            total_invoiced: totalInvoiced,
            total_paid: totalPaid,
            total_collected: totalPaid,
            total_outstanding: Math.max(0, totalInvoiced - totalPaid),
            total_expenses: totalExpenses,
            net_profit: totalPaid - totalExpenses,
          },
          error: null,
        };
      }

      case 'get_project_financials_summary':
      case 'get_project_statement_summary': {
        const projectId = args.p_project_id || args.project_id;
        const invoices = await queryAll<any>('SELECT * FROM "invoices" WHERE project_id = ?', [projectId]);
        const payments = await queryAll<any>('SELECT * FROM "payments" WHERE project_id = ?', [projectId]);
        const expenses = await queryAll<any>('SELECT * FROM "expenses" WHERE project_id = ?', [projectId]);
        const totalInvoiced = invoices.reduce((s, i) => s + Number(i.total_amount || 0), 0);
        const totalPaid = payments.filter((p) => p.status === 'verified').reduce((s, p) => s + Number(p.amount || 0), 0);
        const totalExpenses = expenses.reduce((s, e) => s + Number(e.amount || 0), 0);
        return {
          data: {
            project_id: projectId,
            total_invoiced: totalInvoiced,
            total_paid: totalPaid,
            total_outstanding: Math.max(0, totalInvoiced - totalPaid),
            total_expenses: totalExpenses,
            invoices,
            payments,
          },
          error: null,
        };
      }

      case 'get_public_invoice': {
        const inv = await queryOne('SELECT * FROM "invoices" WHERE id = ?', [args.p_invoice_id || args.invoice_id]);
        return { data: inv, error: null };
      }

      case 'get_public_receipt': {
        const pay = await queryOne('SELECT * FROM "payments" WHERE id = ?', [args.p_payment_id || args.payment_id]);
        return { data: pay, error: null };
      }

      case 'get_expense_by_category': {
        const rows = await queryAll<{ category: string; total: number }>(
          'SELECT category, COALESCE(SUM(amount), 0) as total FROM "expenses" GROUP BY category'
        );
        return { data: rows, error: null };
      }

      case 'get_revenue_by_project': {
        const rows = await queryAll<{ project_id: string; total: number }>(
          'SELECT project_id, COALESCE(SUM(amount), 0) as total FROM "payments" WHERE status = ? GROUP BY project_id',
          ['verified']
        );
        return { data: rows, error: null };
      }

      case 'get_outstanding_balances': {
        const rows = await queryAll<any>(
          `SELECT p.id as project_id, p.name as project_name, p.client_name,
                  COALESCE((SELECT SUM(total_amount) FROM "invoices" i WHERE i.project_id = p.id), 0) as total_invoiced,
                  COALESCE((SELECT SUM(amount) FROM "payments" pay WHERE pay.project_id = p.id AND pay.status = 'verified'), 0) as total_paid
           FROM "projects" p WHERE p.deleted_at IS NULL`
        );
        return {
          data: rows.map((r) => ({ ...r, outstanding: Math.max(0, Number(r.total_invoiced) - Number(r.total_paid)) })),
          error: null,
        };
      }

      case 'sync_bank_balances_rpc': {
        const banks = await queryAll<any>('SELECT * FROM "bank_accounts"');
        return { data: banks, error: null };
      }

      case 'cleanup_retention_data':
        return { data: { deleted: 0 }, error: null };

      default:
        // Fallback for any remaining reporting RPCs so UI degrades gracefully
        return { data: [], error: null };
    }
  } catch (err: any) {
    return { data: null, error: { message: err?.message || String(err) } };
  }
}
