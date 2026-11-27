import Link from "next/link";
import { Icon } from "@/components/icons";
import { AuthShowcase } from "@/components/auth-showcase";
import { startSlackSignIn } from "./actions";

export default async function Login({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  return <main className="auth-shell">
    <div className="auth-aside"><Link className="brand" href="/"><span>noted<span className="brand-dot">.</span></span></Link><div className="auth-intro"><p className="eyebrow">A CLEARER WAY TO WORK</p><h1>Good work<br />stays in view.</h1><p>Bring tasks and the people behind them together.</p><AuthShowcase /></div></div>
    <div className="auth-main"><div className="auth-content"><Link className="back-link" href="/"><Icon name="arrow-left" /> Back</Link><p className="eyebrow">WELCOME BACK</p><h2>Sign in to Noted</h2><p>Continue with your approved Slack workspace account.</p>
      {status === "awaiting_access" ? <div className="feedback error" role="status">Your workspace membership needs to be verified before you can access tasks.</div> : null}
      {status === "unavailable" ? <div className="feedback error" role="alert">Sign-in is unavailable. Check the test configuration and try again.</div> : null}
      <form action={startSlackSignIn}><button className="button button-primary login-button" type="submit"><Icon name="slack" />Continue with Slack</button></form>
      <p className="login-note">Your workspace membership determines your access.</p></div></div>
  </main>;
}
