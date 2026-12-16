"use client";
import { useCallback, useEffect, useState } from "react";
import { Footer, StaffHeader } from "@/components/TopBar";
import { toast } from "@/lib/client/toast";

interface Item {
  id: string;
  version: string;
  source: string;
  url: string;
  titleEn: string;
  titleHi: string;
  textEn: string;
  textHi: string;
  reviewedOn: string;
  needsVerification: boolean;
}
interface Hist extends Omit<Item, "reviewedOn"> {
  itemId: string;
  status: string;
  editedBy: string;
  approvedBy: string | null;
  note: string | null;
  createdAt: string;
}

const STATUS_CLS: Record<string, string> = { draft: "info", submitted: "warn", approved: "ok", published: "ok", superseded: "", rejected: "block" };

export default function Page() {
  const [d, setD] = useState<{ role: string; user: string; items: Item[]; history: Hist[] } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [edit, setEdit] = useState<Item | null>(null);
  const [note, setNote] = useState("");
  const load = useCallback(async () => {
    const r = await fetch("/api/admin/kb");
    if (!r.ok) return setErr("Sign in as a content editor, content approver or admin.");
    setD(await r.json());
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  const post = async (body: Record<string, unknown>) => {
    const r = await fetch("/api/admin/kb", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json();
    if (!r.ok) toast(j.error);
    else if (j.version) toast(`Published ${j.version}. Answers now cite it.`);
    load();
    return r.ok;
  };
  if (err)
    return (
      <>
        <StaffHeader title="Content console" />
        <main style={{ maxWidth: 900, margin: "20px auto", padding: "0 24px" }}>
          <div className="note">{err}</div>
        </main>
      </>
    );
  const unverified = d?.items.filter((i) => i.needsVerification) || [];
  const pending = d?.history.filter((h) => ["draft", "submitted", "approved"].includes(h.status)) || [];
  const canEdit = d && (d.role === "content_editor" || d.role === "admin");
  const canApprove = d && (d.role === "content_approver" || d.role === "admin");
  return (
    <>
      <StaffHeader title="Content console" />
      <main style={{ maxWidth: 1320, margin: "0 auto", padding: "6px 24px", display: "flex", flexDirection: "column", gap: 14 }}>
        <div>
          <div className="eyebrow">SIDBI owns and controls the content</div>
          <h1 className="h1" style={{ fontSize: 34 }}>Approved knowledge base</h1>
          <p className="sub">The only source Saathi may answer from. Edit → submit → approve (a second person) → publish creates a new version; answers cite it immediately.</p>
        </div>
        {unverified.length > 0 && (
          <div className="note" style={{ fontSize: 13 }} data-testid="unverified-banner">
            <b>{unverified.length} item(s) still need SIDBI verification:</b> {unverified.map((i) => i.id).join(", ")}. Scheme figures are demo content until verified against the official source.
          </div>
        )}
        {pending.length > 0 && (
          <div className="sect">
            <h2>Workflow queue</h2>
            {pending.map((h) => (
              <div className="case" key={h.id} data-testid="queue-item">
                <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                  <b>
                    {h.itemId} → {h.version}
                  </b>
                  <span className={"pill " + (STATUS_CLS[h.status] || "")}>{h.status}</span>
                  <span className="muted">
                    edited by {h.editedBy}
                    {h.approvedBy ? ` · approved by ${h.approvedBy}` : ""}
                    {h.note ? ` · “${h.note}”` : ""}
                  </span>
                  <span style={{ marginLeft: "auto", display: "flex", gap: 6 }}>
                    {canEdit && h.status === "draft" && <button className="btn primary" onClick={() => post({ action: "submit", draftId: h.id })}>Submit for approval</button>}
                    {canApprove && h.status === "submitted" && (
                      <>
                        <button className="btn primary" onClick={() => post({ action: "approve", draftId: h.id })}>Approve</button>
                        <button className="btn" onClick={() => post({ action: "reject", draftId: h.id })}>Reject</button>
                      </>
                    )}
                    {canApprove && h.status === "approved" && <button className="btn primary" data-testid="publish" onClick={() => post({ action: "publish", draftId: h.id })}>Publish {h.version}</button>}
                  </span>
                </div>
                <div className="sub" style={{ marginTop: 4 }}>{h.textEn}</div>
                <div className="sub" lang="hi">{h.textHi}</div>
              </div>
            ))}
          </div>
        )}
        {edit && (
          <div className="sect" data-testid="editor">
            <h2>
              Edit {edit.id} (live {edit.version} → draft)
            </h2>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              {(["titleEn", "titleHi", "source", "url"] as const).map((k) => (
                <label key={k} className="field">
                  <label>{k}</label>
                  <input value={edit[k]} onChange={(e) => setEdit({ ...edit, [k]: e.target.value })} />
                </label>
              ))}
              <label className="field">
                <label>textEn</label>
                <textarea className="input" rows={4} value={edit.textEn} onChange={(e) => setEdit({ ...edit, textEn: e.target.value })} />
              </label>
              <label className="field">
                <label>textHi</label>
                <textarea className="input" lang="hi" rows={4} value={edit.textHi} onChange={(e) => setEdit({ ...edit, textHi: e.target.value })} />
              </label>
            </div>
            <div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 8, flexWrap: "wrap" }}>
              <label className="badge" style={{ display: "flex", gap: 6 }}>
                <input type="checkbox" checked={!edit.needsVerification} onChange={(e) => setEdit({ ...edit, needsVerification: !e.target.checked })} />
                Verified against the official source
              </label>
              <input className="input" style={{ flex: 1 }} placeholder="Change note (e.g. verified on CBIC site)" value={note} onChange={(e) => setNote(e.target.value)} />
              <button
                className="btn primary"
                onClick={async () => {
                  if (await post({ action: "draft", itemId: edit.id, ...edit, note })) {
                    setEdit(null);
                    setNote("");
                  }
                }}
              >
                Save draft
              </button>
              <button className="btn" onClick={() => setEdit(null)}>Cancel</button>
            </div>
          </div>
        )}
        <div className="sect" style={{ overflowX: "auto" }}>
          <table>
            <thead>
              <tr>{["ID", "Version", "Title", "Approved text (EN / HI)", "Source", "Reviewed", ""].map((h) => <th key={h}>{h}</th>)}</tr>
            </thead>
            <tbody>
              {d?.items.map((i) => (
                <tr key={i.id}>
                  <td><b>{i.id}</b></td>
                  <td>
                    {i.version}
                    {i.needsVerification && <div><span className="pill warn">needs verification</span></div>}
                  </td>
                  <td>{i.titleEn}<div className="muted" lang="hi">{i.titleHi}</div></td>
                  <td style={{ maxWidth: 520 }}>{i.textEn}<div className="muted" lang="hi">{i.textHi}</div></td>
                  <td><a href={i.url} target="_blank" rel="noopener noreferrer">{i.source}</a></td>
                  <td>{i.reviewedOn}</td>
                  <td>{canEdit && <button className="btn" data-testid={`edit-${i.id}`} onClick={() => setEdit(i)}>Edit</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="sect">
          <h2>Version history</h2>
          <table>
            <thead><tr>{["When", "Item", "Version", "Status", "Edited", "Approved", "Note"].map((h) => <th key={h}>{h}</th>)}</tr></thead>
            <tbody>
              {d?.history.slice(0, 40).map((h) => (
                <tr key={h.id}>
                  <td>{new Date(h.createdAt).toLocaleString("en-IN")}</td>
                  <td>{h.itemId}</td>
                  <td>{h.version}</td>
                  <td><span className={"pill " + (STATUS_CLS[h.status] || "")}>{h.status}</span></td>
                  <td>{h.editedBy}</td>
                  <td>{h.approvedBy}</td>
                  <td>{h.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>
      <Footer />
    </>
  );
}
