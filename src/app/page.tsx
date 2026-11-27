import Link from "next/link";

export default function Home() {
  return <main className="auth-shell">
    <div className="auth-aside"><Link className="brand" href="/"><span className="brand-mark" aria-hidden="true">n</span><span>noted<span className="brand-dot">.</span></span></Link><div className="auth-intro"><p className="eyebrow">WORK, WITH CONTEXT</p><h1>Make the important<br />things happen.</h1><p>One place for the work your team needs to keep moving.</p></div><p className="auth-footnote">Made for the work behind the conversation.</p></div>
    <div className="auth-main"><div className="auth-content"><p className="eyebrow">YOUR WORKSPACE</p><h2>Welcome to Noted</h2><p>See what needs your attention and keep your team on the same page.</p><Link className="button button-primary login-button" href="/login">Continue to sign in <span aria-hidden="true">→</span></Link><p className="login-note">Access is limited to approved workspace members.</p></div></div>
  </main>;
}
