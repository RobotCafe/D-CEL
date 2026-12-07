import { redirect } from "next/navigation";
import { getSettingsSafe } from "@/lib/settings/safe";
import { getSession } from "@/lib/session";
import { contactDicesMarkdown } from "@/lib/content";
import { InlineMd } from "@/components/Markdownish";
import { SignInForm } from "@/components/auth/SignInForm";

export const metadata = { title: "Sign in" };

export default async function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  if (await getSession().catch(() => null)) redirect("/dashboard");
  const s = await getSettingsSafe();
  const { email } = await searchParams;
  const method = s.signInMethod === "password" ? "password" : "emailLink";
  return (
    <div className="wrap page">
      <div className="card" style={{ maxWidth: 440 }}>
        <h1 style={{ fontSize: 28 }}>Welcome</h1>
        <p className="muted" style={{ margin: 0 }}>Anyone can become a member. Sign in or create your account.</p>
        <SignInForm method={method} initialEmail={typeof email === "string" ? email : ""} />
        <p className="small muted" style={{ margin: 0 }}>
          If cost is a problem, DICES bursaries are available: <InlineMd md={contactDicesMarkdown(s, "contact DICES")} />.
        </p>
      </div>
    </div>
  );
}
