export function AuthShowcase() {
  return <div className="auth-showcase" aria-hidden="true">
    {[{ title: "Draft release notes", status: "Done", type: "completed" }, { title: "Review the pricing page", status: "In progress", type: "in_progress" }, { title: "Send the Friday update", status: "To do", type: "todo" }].map(item => <div className="showcase-row" key={item.title}><span className="showcase-circle" /><strong>{item.title}</strong><span className={`status-pill status-pill-${item.type}`}>{item.status}</span></div>)}
  </div>;
}
