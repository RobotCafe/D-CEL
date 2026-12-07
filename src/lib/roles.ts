// Roles a member can hold. Everyone past the agreement gate is a member; these
// are the extra roles only an admin can grant (server code only).

export type Role = "committee" | "operator" | "volunteer" | "keyholder" | "admin";

export const ROLES: { id: Role; label: string; description: string }[] = [
  { id: "committee", label: "Approval committee", description: "Reviews every request as a conversation: approve, ask for changes, or decline with a reason." },
  { id: "operator", label: "Operator", description: "Loads and unloads jobs, marks them started and done, logs failed prints, runs check-in." },
  { id: "volunteer", label: "Volunteer", description: "Moves through application, vetting, training sign-off, shadowing, then solo sessions." },
  { id: "keyholder", label: "Key holder", description: "Enters the space outside operator sessions. Only after vetting and after the insurer is told." },
  { id: "admin", label: "Admin", description: "Assigns roles, edits settings and the design, sees reports." },
];

export const ROLE_IDS = ROLES.map((r) => r.id);

export function isRole(v: unknown): v is Role {
  return typeof v === "string" && (ROLE_IDS as string[]).includes(v);
}

export function roleLabel(r: string): string {
  return ROLES.find((x) => x.id === r)?.label ?? r;
}

export const VOLUNTEER_STAGES = [
  { id: "application", label: "Application" },
  { id: "vetting", label: "Committee vetting" },
  { id: "training", label: "Training sign-off" },
  { id: "shadowing", label: "Shadowing trial" },
  { id: "solo", label: "Solo sessions" },
] as const;

export type VolunteerStage = (typeof VOLUNTEER_STAGES)[number]["id"];
