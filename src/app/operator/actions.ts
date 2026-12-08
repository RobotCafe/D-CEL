"use server";
import { measuredForJob, printerStatus } from "@/lib/printers";
import { gramsDiffer } from "@/lib/bridgeRules";
import { writeSummary } from "@/lib/summary";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "@/lib/firebase/admin";
import { getSettings } from "@/lib/settings/store";
import { asStaff, type ActionState } from "@/lib/adminActions";
import { getRequest, materialOptions, setStatus } from "@/lib/requests";
import { costEstimate, formatMoney, statusInfo } from "@/lib/requestRules";
import { holdEnds, localDate, paymentStatus, showUpOk, PAYMENT_METHODS, type PaymentMethod } from "@/lib/queueRules";
import { sessionsOn, sessionDateLabel } from "@/lib/sessions";
import { allowance, changeStock, emailMember, getJob, jobPayments, jobsCol, logEvent, memberJobs } from "@/lib/jobs";

const num = (form: FormData, key: string, label: string, max = 100000) => {
  const v = String(form.get(key) ?? "").trim();
  const n = Number(v);
  if (!v || !Number.isFinite(n) || n < 0 || n > max) throw new Error(`${label} must be a number.`);
  return Math.round(n * 100) / 100;
};

const note = (form: FormData, key = "note", required = false, label = "A note") => {
  const v = String(form.get(key) ?? "").trim().slice(0, 1000);
  if (required && !v) throw new Error(`${label} is required.`);
  return v;
};

function refresh() {
  revalidatePath("/operator");
  revalidatePath("/queue");
}

const showUp = (s: Awaited<ReturnType<typeof getSettings>>) => ({
  enabled: s.showUpRuleEnabled !== false,
  window: s.showUpWindow === "period" ? ("period" as const) : ("same-day" as const),
  windowDays: typeof s.showUpWindowDays === "number" ? s.showUpWindowDays : null,
});

// ---------------------------------------------------------------------------
// Check-in and the show-up rule

/** Checks a member in at today's session. Their approved prints can then be sliced. */
export async function checkIn(_: ActionState, form: FormData): Promise<ActionState> {
  return asStaff(["operator"], async (actor) => {
    const memberId = String(form.get("memberId") ?? "");
    if (!/^[A-Za-z0-9]{10,40}$/.test(memberId)) throw new Error("Choose a member.");
    const today = localDate(new Date());
    const mref = db().collection("members").doc(memberId);
    const m = (await mref.get()).data();
    if (!m || m.deleted) throw new Error("Member not found.");
    const [session] = await sessionsOn(today);
    const id = `${today}_${memberId}`;
    const ref = db().collection("checkIns").doc(id);
    const already = (await ref.get()).exists;
    if (!already) {
      await ref.set({ member: memberId, memberName: m.name ?? m.email, session: session?.id ?? null, date: today, at: FieldValue.serverTimestamp(), by: actor.uid, byName: actor.name });
      await mref.update({ lastCheckIn: today });
    }
    const reqs = await db().collection("requests").where("member", "==", memberId).where("status", "in", ["approved", "sliced", "queued", "ready"]).get();
    const first = String(m.name ?? "").split(" ")[0] || "there";
    const lines = reqs.docs.map((d) => {
      const r = d.data();
      const what = r.status === "approved" ? "can now be sliced and priced" : statusInfo(r.status).label.toLowerCase();
      return `Your ${r.title} ${what}.`;
    });
    refresh();
    return `${already ? "Already checked in" : "Checked in"}, ${first}.${m.photoOptOut ? " (Please do not photograph this member.)" : ""} ${lines.join(" ")}`.trim();
  });
}

/** Waives the show-up rule for one approved request, with a recorded note. */
export async function waiveShowUp(_: ActionState, form: FormData): Promise<ActionState> {
  return asStaff(["operator", "committee"], async (actor) => {
    const s = await getSettings();
    if (s.showUpWaivable === false) throw new Error("The show-up rule cannot be waived (see Settings).");
    const id = String(form.get("requestId") ?? "");
    const text = note(form, "note", true, "The reason for the waiver");
    const r = await getRequest(id);
    if (!r || r.status !== "approved") throw new Error("Choose an approved request.");
    await db().collection("requests").doc(id).update({ showUpWaiver: { by: actor.uid, byName: actor.name, note: text, at: FieldValue.serverTimestamp() } });
    await db().collection("requests").doc(id).collection("history").add({ from: "approved", to: "approved", by: actor.uid, byName: actor.name, note: `Show-up rule waived: ${text}`, at: FieldValue.serverTimestamp() });
    refresh();
    return `Waived for ${r.title}. It can be sliced now.`;
  });
}

// ---------------------------------------------------------------------------
// Slicing and payment

/**
 * The operator enters the real grams (with purge waste) and hours from the
 * slicer. The site prices the job from the rates in settings. A zero amount
 * needs no payment and queues at once.
 */
export async function sliceRequest(requestId: string, _: ActionState, form: FormData): Promise<ActionState> {
  return asStaff(["operator"], async (actor) => {
    const s = await getSettings();
    const r = await getRequest(requestId);
    if (!r || r.status !== "approved") throw new Error("This request is not waiting to be sliced.");
    const today = localDate(new Date());
    const memberSnap = await db().collection("members").doc(r.member).get();
    const reqSnap = await db().collection("requests").doc(requestId).get();
    if (!showUpOk({ lastCheckIn: memberSnap.data()?.lastCheckIn ?? null, today, waived: !!reqSnap.data()?.showUpWaiver }, showUp(s))) {
      throw new Error("The member has not checked in yet. Check them in, or waive the show-up rule with a note.");
    }
    const grams = num(form, "grams", "Grams", 10000);
    const hours = num(form, "hours", "Hours", 500);
    const materialId = String(form.get("materialId") ?? "") || r.materialId;
    const material = (await materialOptions()).find((m) => m.id === materialId);

    const jobs = await memberJobs(r.member);
    const a = allowance(jobs, s, today);
    if (a.activeLimit !== null && a.activeJobs >= a.activeLimit) {
      throw new Error(`The member already has ${a.activeJobs} active job${a.activeJobs === 1 ? "" : "s"} (limit ${a.activeLimit}).`);
    }
    if (r.purpose === "personal") {
      if (a.gramsLeft !== null && grams > a.gramsLeft) throw new Error(`Over the personal allowance: ${a.gramsLeft} g left this month.`);
      if (a.hoursLeft !== null && hours > a.hoursLeft) throw new Error(`Over the personal allowance: ${a.hoursLeft} h left this month.`);
    }
    const rate = (v: unknown) => (typeof v === "number" ? v : null);
    const quote = costEstimate({ ratePerGram: rate(s.ratePerGram), ratePerHour: rate(s.ratePerHour), recoveryLineAmount: rate(s.recoveryLineAmount) }, grams, hours) ?? 0;
    const free = quote <= 0;
    const jobRef = jobsCol().doc();
    await db().runTransaction(async (tx) => {
      const snap = await tx.get(db().collection("requests").doc(requestId));
      if (snap.data()?.status !== "approved") throw new Error("This request has moved on. Please reload.");
      tx.create(jobRef, {
        request: requestId,
        member: r.member,
        memberName: r.memberName,
        title: r.title,
        purpose: r.purpose,
        programId: r.programId,
        approvedAt: snap.data()?.approvedAt ?? Date.now(),
        reprint: false,
        grams,
        hours,
        materialId: material?.id ?? null,
        materialLabel: material?.label ?? r.materialLabel,
        quote,
        status: free ? "queued" : "sliced",
        paid: free,
        paymentFlag: null,
        counts: true,
        month: today.slice(0, 7),
        createdAt: FieldValue.serverTimestamp(),
        slicedBy: actor.uid,
        slicedByName: actor.name,
      });
      setStatus(tx, requestId, "approved", free ? "queued" : "sliced", actor, { currentJob: jobRef.id, finalCost: quote, slicedGrams: grams, slicedHours: hours });
    });
    if (free) await emailMember(r.member, `Queued: ${r.title}`, ["Your print is in the queue. You can follow it on the queue board."], requestId, s);
    refresh();
    return free ? "Sliced. No payment needed, so it is queued." : `Sliced. Amount due: ${formatMoney(quote)}.`;
  });
}

/** Records a payment, bursary or waiver. The job queues only when it is covered. */
export async function recordPayment(jobId: string, _: ActionState, form: FormData): Promise<ActionState> {
  return asStaff(["operator"], async (actor) => {
    const s = await getSettings();
    const job = await getJob(jobId);
    if (!job || job.status !== "sliced") throw new Error("This job is not waiting for payment.");
    const method = String(form.get("method") ?? "") as PaymentMethod;
    const enabled = (s.paymentMethods ?? {}) as Record<string, boolean>;
    if (!PAYMENT_METHODS.some((m) => m.key === method) || enabled[method] === false) throw new Error("Choose a payment method that is switched on in settings.");
    const covers = method === "bursary" || method === "waiver";
    const received = covers ? 0 : num(form, "received", "Amount received", 10000);
    const text = note(form, "note", covers, "A note");
    const zeffy = String(form.get("zeffyPaymentId") ?? "").trim().slice(0, 100) || null;

    const prior = await jobPayments(jobId);
    const status = paymentStatus(job.quote, [...prior.map((p) => ({ method: p.method, received: p.received })), { method, received }]);
    await db().runTransaction(async (tx) => {
      const snap = await tx.get(jobsCol().doc(jobId));
      if (snap.data()?.status !== "sliced") throw new Error("This job has moved on. Please reload.");
      tx.create(db().collection("payments").doc(), {
        job: jobId,
        request: job.request,
        member: job.member,
        memberName: job.memberName,
        quote: job.quote,
        received,
        method,
        zeffyPaymentId: zeffy,
        note: text || null,
        date: localDate(new Date()),
        recordedBy: actor.uid,
        recordedByName: actor.name,
        at: FieldValue.serverTimestamp(),
      });
      tx.update(jobsCol().doc(jobId), { paid: status.paid, paymentFlag: status.flag, ...(status.paid ? { status: "queued", paidAt: FieldValue.serverTimestamp() } : {}) });
      if (status.paid) setStatus(tx, job.request, "sliced", "queued", actor);
    });
    if (status.paid) await emailMember(job.member, `Queued: ${job.title}`, ["Thank you. Your print is paid and in the queue. You can follow it on the queue board."], job.request, s);
    refresh();
    if (status.flag === "short") return `Recorded ${formatMoney(received)}, but ${formatMoney(status.received)} of ${formatMoney(job.quote)} has been received. Not marked paid: collect the rest, or record a bursary or waiver.`;
    if (status.flag === "over") return `Paid and queued. Note: ${formatMoney(status.received)} received against ${formatMoney(job.quote)}.`;
    return "Paid and queued.";
  });
}

// ---------------------------------------------------------------------------
// Printing

/** Loads a job on a printer. Refused unless payment, a bursary or a waiver is recorded. */
export async function startJob(jobId: string, _: ActionState, form: FormData): Promise<ActionState> {
  return asStaff(["operator"], async (actor) => {
    const printerId = String(form.get("printerId") ?? "");
    const printer = await db().collection("printers").doc(printerId).get();
    if (!printer.exists || printer.data()?.active === false) throw new Error("Choose an active printer.");
    const busy = await jobsCol().where("printerId", "==", printerId).where("status", "==", "printing").limit(1).get();
    if (!busy.empty) throw new Error(`${printer.data()?.name} is already printing. Mark that job done or failed first.`);
    const job = await getJob(jobId);
    if (!job) throw new Error("Job not found.");
    const status = await printerStatus(printerId);
    const plugFresh = !!status?.seenAt && Date.now() - status.seenAt.getTime() < 5 * 60_000;
    const kwhAtStart = plugFresh && typeof status?.plug?.totalKwh === "number" ? status.plug.totalKwh : null;
    await db().runTransaction(async (tx) => {
      const snap = await tx.get(jobsCol().doc(jobId));
      const d = snap.data();
      if (!d?.paid) throw new Error("Locked: record payment, a bursary or a waiver before loading.");
      if (d.status !== "queued") throw new Error("This job is not in the queue.");
      tx.update(snap.ref, { status: "printing", printerId, printerName: printer.data()?.name ?? "Printer", startedAt: FieldValue.serverTimestamp(), startedBy: actor.uid, kwhAtStart, live: null });
      setStatus(tx, job.request, "queued", "printing", actor, { printerName: printer.data()?.name ?? "Printer" });
    });
    refresh();
    return `Started on ${printer.data()?.name}.`;
  });
}

/** Marks a job done: subtracts the filament from stock, starts the hold, then asks for a photo. */
export async function finishJob(jobId: string, _: ActionState, form: FormData): Promise<ActionState> {
  return asStaff(["operator"], async (actor) => {
    const s = await getSettings();
    const job = await getJob(jobId);
    if (!job || job.status !== "printing") throw new Error("This job is not printing.");
    const operatorGrams = num(form, "grams", "Grams used", 10000);
    const hours = num(form, "hours", "Hours", 500);
    const draw = typeof s.printerAverageDrawKw === "number" ? s.printerAverageDrawKw : null;
    // Prefer what the printer and its plug measured; fall back to the operator's figures.
    const kwhAtStart = ((await jobsCol().doc(jobId).get()).data()?.kwhAtStart as number | undefined) ?? null;
    const measured = await measuredForJob(job, kwhAtStart);
    const grams = measured.grams ?? operatorGrams;
    const share = (typeof s.filamentDifferencePercent === "number" ? s.filamentDifferencePercent : 20) / 100;
    const gramsFlag = measured.grams !== null && gramsDiffer(operatorGrams, measured.grams, share);
    const kWh = measured.kWh ?? (draw !== null ? Math.round(draw * hours * 100) / 100 : null);
    const today = localDate(new Date());
    const holdDays = typeof s.holdPeriodDays === "number" ? s.holdPeriodDays : 7;
    const ends = holdEnds(today, holdDays);
    await db().runTransaction(async (tx) => {
      const snap = await tx.get(jobsCol().doc(jobId));
      if (snap.data()?.status !== "printing") throw new Error("This job has moved on. Please reload.");
      tx.update(snap.ref, {
        status: "done",
        actualGrams: grams,
        actualHours: hours,
        operatorGrams,
        printerGrams: measured.grams,
        gramsSource: measured.grams !== null ? "printer" : "operator",
        gramsFlag,
        printerHours: measured.printSec !== null ? Math.round((measured.printSec / 3600) * 100) / 100 : null,
        kWh,
        kWhEstimated: measured.kWh === null,
        doneAt: FieldValue.serverTimestamp(),
        doneBy: actor.uid,
      });
      setStatus(tx, job.request, "printing", "ready", actor, { readyDate: today, holdEnds: ends, holdReminded: false });
    });
    if (job.materialId && grams > 0) await changeStock(job.materialId, -grams, "used", actor, s, jobId);
    await emailMember(
      job.member,
      `Ready to collect: ${job.title}`,
      [`Your print is ready. Pick it up at a session by ${sessionDateLabel(ends)}. After that, parts are released.`],
      job.request,
      s,
    );
    refresh();
    await writeSummary().catch((err) => console.error("Summary update failed", err));
    redirect(`/operator/jobs/${jobId}/photo`);
  });
}

/**
 * Logs a failed print, without blame. A machine fault or slicer settings get a
 * free reprint at the front of the queue and no charge. A file that needs a
 * change counts against the allowance, and goes back to the member to fix.
 */
export async function failJob(jobId: string, _: ActionState, form: FormData): Promise<ActionState> {
  return asStaff(["operator"], async (actor) => {
    const s = await getSettings();
    const job = await getJob(jobId);
    if (!job || !["printing", "queued"].includes(job.status)) throw new Error("Only a queued or printing job can fail.");
    const cause = String(form.get("cause") ?? "");
    if (!["machine", "settings", "file"].includes(cause)) throw new Error("Choose what happened.");
    const text = note(form, "note", cause === "file", "What needs to change in the file");
    const rawGrams = String(form.get("gramsUsed") ?? "").trim();
    const wasted = rawGrams ? Number(rawGrams) : null;
    if (wasted !== null && !(wasted >= 0 && wasted <= 10000)) throw new Error("Plastic used should be between 0 and 10000 g.");
    const reprintRef = jobsCol().doc();
    await db().runTransaction(async (tx) => {
      const snap = await tx.get(jobsCol().doc(jobId));
      const from = snap.data()?.status;
      tx.update(snap.ref, { status: "failed", failure: { cause, note: text }, counts: cause === "file", failedAt: FieldValue.serverTimestamp(), failedBy: actor.uid, actualGrams: wasted });
      logEvent(tx, { job: jobId, request: job.request, type: "failure", responsible: cause === "file" ? "file" : cause, effect: cause === "file" ? "counts against allowance" : "free reprint", note: text }, actor);
      if (cause === "file") {
        setStatus(tx, job.request, from === "printing" ? "printing" : "queued", "changes", actor, { reason: `The print failed because the file needs a change. ${text}`, currentJob: null }, text);
      } else {
        const d = snap.data()!;
        tx.create(reprintRef, {
          ...d,
          reprint: true,
          reprintOf: jobId,
          quote: 0,
          paid: true,
          paymentFlag: null,
          counts: true,
          status: "queued",
          printerId: null,
          printerName: null,
          startedAt: null,
          failure: null,
          actualGrams: null,
          kwhAtStart: null,
          live: null,
          createdAt: FieldValue.serverTimestamp(),
        });
        setStatus(tx, job.request, from === "printing" ? "printing" : "queued", "queued", actor, { currentJob: reprintRef.id }, `Free reprint after ${cause === "machine" ? "a machine fault" : "a settings problem"}`);
      }
    });
    if (wasted && job.materialId) await changeStock(job.materialId, -wasted, "used", actor, s, jobId, "Failed print");
    if (cause === "file") {
      await emailMember(job.member, `About your print: ${job.title}`, ["The print did not work, and the file needs a change. That is how we learn. Open your request to see what to change and send it again.", `"${text}"`], job.request, s);
    }
    refresh();
    await writeSummary().catch((err) => console.error("Summary update failed", err));
    return cause === "file" ? "Logged. The request is back with the member to fix the file." : "Logged. A free reprint is at the front of the queue.";
  });
}

/** Confirms that a repair print really fixed something (counted on the impact page). */
export async function confirmRepair(requestId: string): Promise<ActionState> {
  return asStaff(["operator", "committee"], async (actor) => {
    const r = await getRequest(requestId);
    if (!r || r.purpose !== "repair") throw new Error("Only repair requests can be confirmed.");
    if (r.repairConfirmed) return "Already confirmed.";
    await db().collection("requests").doc(requestId).update({ repairConfirmed: { by: actor.uid, byName: actor.name, at: FieldValue.serverTimestamp() } });
    await writeSummary().catch((err) => console.error("Summary update failed", err));
    refresh();
    return "Repair confirmed.";
  });
}

export async function markCollected(requestId: string): Promise<ActionState> {
  return asStaff(["operator"], async (actor) => {
    const r = await getRequest(requestId);
    if (!r || r.status !== "ready") throw new Error("This print is not waiting to be collected.");
    await db().runTransaction(async (tx) => {
      setStatus(tx, requestId, "ready", "collected", actor, { collectedAt: FieldValue.serverTimestamp() });
      logEvent(tx, { job: null, request: requestId, type: "pickup" }, actor);
    });
    refresh();
    return `${r.title} collected.`;
  });
}

/** Skips the photo prompt; the job stays on the "ask again" list. */
export async function skipPhoto(jobId: string): Promise<ActionState> {
  return asStaff(["operator"], async () => {
    await jobsCol().doc(jobId).update({ photoSkipped: true });
    refresh();
    redirect("/operator");
  });
}
