import { ASSURANCE } from "@/lib/i18n/narrative";

export default function Assurance() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }} data-testid="assurance">
      <div>
        <div className="eyebrow">Assurance</div>
        <h1 className="h1">Built to be trusted by SIDBI and MSMEs</h1>
      </div>
      <div className="assure">
        {ASSURANCE.map((a, i) => (
          <div className="feat" key={a.b} style={{ animationDelay: `${i * 0.08}s` }}>
            <div className="ic">{a.ic}</div>
            <div>
              <b>{a.b}</b>
              <span>{a.s}</span>
            </div>
          </div>
        ))}
      </div>
      <div className="banner" style={{ animation: "fadeUp .5s .7s both" }}>
        <div className="orb" style={{ width: 38, height: 38 }} />
        No AI credit, legal or filing decisions. Ever.
      </div>
    </div>
  );
}
