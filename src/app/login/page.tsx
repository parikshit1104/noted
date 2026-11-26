import Link from "next/link";
import { startSlackSignIn } from "./actions";

export default async function Login({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  return <main className="simple-page">
    <Link className="brand" href="/"><span className="brand-mark" aria-hidden="true">n</span><span>noted<span className="brand-dot">.</span></span></Link>
    <div className="simple-panel login-panel">
      <p className="eyebrow">WELCOME TO NOTED</p>
      <h1>Sign in to your workspace</h1>
      <p>Keep your tasks and their context in one place.</p>
      {status === "awaiting_access" ? <div className="feedback error" role="status">Your workspace membership needs to be verified before you can access tasks.</div> : null}
      {status === "unavailable" ? <div className="feedback error" role="alert">Sign-in is unavailable. Check the test configuration and try again.</div> : null}
      <form action={startSlackSignIn}><button className="button button-primary login-button" type="submit">Continue with Slack</button></form>
      <p className="login-note">Use your Noted Test workspace account.</p>
    </div>
  </main>;
}
