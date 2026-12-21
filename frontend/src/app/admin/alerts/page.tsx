import { AdminHead, Empty, Panel } from "@/components/admin/parts";
import { ActionButton } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin";
import type { Announcement, AuditRow } from "@/lib/db/types";
import { formatDate } from "@/lib/format";
import { deleteAnnouncement, testEmail } from "../actions";
import { Composer } from "./Composer";

export const metadata = { title: "Alerts & Logs" };

export default async function AlertsPage() {
  const { sb } = await requireAdmin();
  const [{ data: anns }, { data: audit }] = await Promise.all([
    sb.from("announcements").select("*").order("created_at", { ascending: false }).limit(50),
    sb.from("admin_audit_log").select("*").order("at", { ascending: false }).limit(100),
  ]);
  return (
    <>
      <AdminHead
        cap="In-app announcement banner"
        title="Alerts & Logs"
        lede="Announcements go to the website, the app or both, on a schedule. Every admin change below is in the audit ledger."
      >
        <div className="admin-head__actions">
          <ActionButton className="btn btn-ghost" action={testEmail}>
            Send test email
          </ActionButton>
          <span className="t-label">Sends you a test through Resend.</span>
        </div>
      </AdminHead>
      <Panel cap="Compose" note="Preview in both themes and both views as you type.">
        <Composer />
      </Panel>
      <Panel cap="Announcements">
        {anns?.length ? (
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Target</th>
                  <th>Window</th>
                  <th>State</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {(anns as Announcement[]).map((a) => (
                  <tr key={a.id}>
                    <td data-label="Title">
                      <strong>{a.title}</strong>
                      <br />
                      <span className="muted">{a.body_md}</span>
                    </td>
                    <td data-label="Target">{a.target}</td>
                    <td data-label="Window">
                      {a.starts_at ? formatDate(a.starts_at) : "now"} →{" "}
                      {a.ends_at ? formatDate(a.ends_at) : "open"}
                    </td>
                    <td data-label="State">
                      <span className="pill-state" data-on={a.is_active}>
                        {a.is_active ? a.severity : "off"}
                      </span>
                    </td>
                    <td className="tbl__actions">
                      <ActionButton
                        className="btn btn-quiet"
                        confirm="Delete this announcement?"
                        action={deleteAnnouncement.bind(null, a.id)}
                      >
                        Delete
                      </ActionButton>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty>No announcements.</Empty>
        )}
      </Panel>
      <Panel cap="Audit ledger" note="The last 100 admin changes.">
        {audit?.length ? (
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>When</th>
                  <th>Who</th>
                  <th>What</th>
                  <th>Change</th>
                </tr>
              </thead>
              <tbody>
                {(audit as AuditRow[]).map((r) => (
                  <tr key={r.id}>
                    <td data-label="When" className="t-num">{new Date(r.at).toLocaleString("en-IN")}</td>
                    <td data-label="Who" className="t-num">{r.actor ? r.actor.slice(0, 8) : "system"}</td>
                    <td data-label="What">
                      {r.op} {r.table_name} <span className="muted">{r.row_pk}</span>
                    </td>
                    <td data-label="Change" className="tbl__wide">
                      <code style={{ fontSize: "0.72rem", wordBreak: "break-all" }}>
                        {JSON.stringify(r.diff).slice(0, 220)}
                      </code>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty>Nothing logged yet.</Empty>
        )}
      </Panel>
    </>
  );
}
