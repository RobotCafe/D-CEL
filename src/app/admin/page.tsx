import Link from "next/link";
import { db } from "@/lib/firebase/admin";

export const metadata = { title: "Overview" };

export default async function AdminHome() {
  // Deleted members keep a nameless stub for statistics, so subtract them.
  const [allMembers, deletedMembers, openRequests, programs, printers] = await Promise.all([
    db().collection("members").count().get(),
    db().collection("members").where("deleted", "==", true).count().get(),
    db().collection("dataRequests").where("status", "==", "open").count().get(),
    db().collection("programs").count().get(),
    db().collection("printers").count().get(),
  ]);
  const tiles = [
    { label: "Members", value: allMembers.data().count - deletedMembers.data().count, href: "/admin/roles" },
    { label: "Open data requests", value: openRequests.data().count, href: "/admin/data-requests" },
    { label: "Programs", value: programs.data().count, href: "/admin/programs" },
    { label: "Printers", value: printers.data().count, href: "/admin/printers" },
  ];
  return (
    <div className="wrap page">
      <h1>Admin</h1>
      <div className="row" style={{ gap: 16, alignItems: "stretch" }}>
        {tiles.map((t) => (
          <Link key={t.label} href={t.href} className="card" style={{ flex: "1 1 200px", textDecoration: "none", color: "inherit", gap: 4 }}>
            <span style={{ fontFamily: "var(--font-heading)", fontSize: 36, fontWeight: 700 }}>{t.value}</span>
            <span className="muted">{t.label}</span>
          </Link>
        ))}
      </div>
      <div className="card">
        <h2>Where things are</h2>
        <ul className="list small">
          <li><Link href="/admin/roles">Roles</Link>: invite people, grant and remove roles, volunteer stages, orientation dates.</li>
          <li><Link href="/admin/settings">Settings</Link>: every rule, number and threshold, with a change log.</li>
          <li><Link href="/admin/design">Design</Link>: colours, fonts and logo, with a live preview.</li>
          <li><Link href="/admin/programs">Programs</Link>, <Link href="/admin/groups">groups</Link> and <Link href="/admin/printers">printers</Link>.</li>
          <li><Link href="/admin/data-requests">Data requests</Link>: downloads and deletion requests, with due dates.</li>
        </ul>
      </div>
    </div>
  );
}
