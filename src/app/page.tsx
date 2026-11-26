import Link from "next/link";

export default function Home() {
  return <main className="simple-page">
    <Link className="brand" href="/"><span className="brand-mark" aria-hidden="true">n</span><span>noted<span className="brand-dot">.</span></span></Link>
    <div className="simple-panel">
      <p className="eyebrow">YOUR WORK, IN ONE PLACE</p>
      <h1>From conversation to completion.</h1>
      <p>Keep track of what matters, without losing the context behind it.</p>
      <Link className="button button-primary" href="/login">Sign in with Slack</Link>
    </div>
  </main>;
}
