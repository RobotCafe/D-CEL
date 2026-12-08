import { redirect } from "next/navigation";
import { requireSignedIn, memberGate } from "@/lib/session";
import { getSettings } from "@/lib/settings/store";
import { AGREEMENTS, requiredVersions } from "@/lib/agreements";
import { Brand } from "@/components/Brand";
import { SignOutButton } from "@/components/SignOutButton";
import { SiteFooter } from "@/components/SiteFooter";
import { GateForm } from "./GateForm";
import { ResendGuardian } from "./ResendGuardian";

export const metadata = { title: "Before you start" };

// The agreement gate: the first screen after sign-in. Until it is complete the
// only things available are reading the terms and signing out.
export default async function WelcomePage({ searchParams }: PageProps<"/welcome">) {
  const { member } = await requireSignedIn();
  const settings = await getSettings();
  const gate = await memberGate(member);
  if (gate.state === "ok") redirect("/dashboard");
  const required = requiredVersions(settings.photoReleaseRequired !== false);
  const { sent, edit } = await searchParams;
  const retention = settings.retentionFilesDays === null ? " [retention to be set]" : "";

  return (
    <>
      <header className="site-header">
        <div className="wrap">
          <Brand name={String(settings.siteName)} href="/welcome" />
          <SignOutButton />
        </div>
      </header>
      <main className="wrap page">
        {gate.state === "waiting-for-guardian" && edit !== "1" ? (
          <div className="card featured" style={{ maxWidth: 760 }}>
            <div className="eyebrow">Almost there</div>
            <h1 style={{ fontSize: 28 }}>Waiting for your parent or guardian</h1>
            <p style={{ margin: 0 }}>
              {sent ? "Thank you. " : ""}We emailed <strong>{member.guardianEmail}</strong> a link to confirm your agreements.
              You can use the site as soon as they confirm. The link works for 30 days.
            </p>
            <ResendGuardian />
            <p className="small muted" style={{ margin: 0 }}>
              Wrong address? <a href="/welcome?edit=1">Change the guardian&apos;s email</a>.
            </p>
          </div>
        ) : (
          <div className="card featured" style={{ maxWidth: 820 }}>
            <h1 style={{ fontSize: 28 }}>Before you start, {Object.keys(required).length} quick agreements</h1>
            <p className="muted" style={{ margin: 0 }}>
              We keep a record of what you agreed to and when. If any text changes, we will ask again. You can read
              everything you agreed to on your profile.
            </p>
            <GateForm
              docs={AGREEMENTS.map((a) => ({
                id: a.id,
                title: a.title,
                summary: a.summary,
                version: a.version,
                required: a.id in required,
                previouslyAccepted: member.agreed[a.id] ?? null,
              }))}
              name={member.name ?? ""}
              isMinor={member.isMinor}
              guardianEmail={member.guardianEmail ?? ""}
              photoOptOut={member.photoOptOut}
              ageGroups={Array.isArray(settings.ageGroups) ? settings.ageGroups : []}
              ageGroup={member.ageGroup ?? ""}
              retentionNote={retention}
            />
          </div>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
