import assert from "node:assert/strict";
import { randomBytes, randomInt } from "node:crypto";
import { registerHooks } from "node:module";
import { describe, it } from "node:test";
import { context, resetContext } from "./helpers/rbac-context.mjs";

// FR-04: Run the real Save Notes API with a simulated Doctor session and
// an in-memory database. All displayed notes are synthetic QA examples.
const rootUrl = new URL("../", import.meta.url);
const appUrl = new URL("app/", rootUrl).href;

registerHooks({
  resolve(specifier, resolutionContext, nextResolve) {
    if (resolutionContext.parentURL?.startsWith(appUrl)) {
      if (["@/lib/server/session", "@/lib/supabase/admin"].includes(specifier)) {
        return nextResolve(new URL("helpers/rbac-context.mjs", import.meta.url).href, resolutionContext);
      }
      if (specifier.startsWith("@/")) {
        return nextResolve(new URL(`${specifier.slice(2)}.ts`, rootUrl).href, resolutionContext);
      }
      if (specifier === "next/server") {
        return nextResolve("next/server.js", resolutionContext);
      }
    }
    return nextResolve(specifier, resolutionContext);
  },
});

// Use a temporary random QA key. Never load .env.local or print the key.
const { PATCH, GET, decryptNotes } = await (async () => {
  const originalKey = process.env.FIELD_ENCRYPTION_KEY;
  try {
    process.env.FIELD_ENCRYPTION_KEY = randomBytes(32).toString("hex");
    const { PATCH } = await import("../app/api/appointments/[id]/route.ts");
    const { GET } = await import("../app/api/appointments/route.ts");
    const { decryptNotes } = await import("../lib/server/crypto.ts");
    return { PATCH, GET, decryptNotes };
  } finally {
    if (originalKey === undefined) delete process.env.FIELD_ENCRYPTION_KEY;
    else process.env.FIELD_ENCRYPTION_KEY = originalKey;
  }
})();

const doctor = { id: "DR-QA", name: "QA Doctor", role: "doctor" };
const appointment = {
  id: "qa-doctor-notes-appointment",
  student_name: "QA Student",
  student_code: "STU-QA",
  chief_complaint: "Synthetic QA visit",
  symptoms: [],
  severity: 3,
  triage_score: 4.5,
  urgency: "Low",
  slot_time: "11:00",
  status: "In-Consultation",
  notes_encrypted: null,
  created_at: "2026-01-01T00:00:00.000Z",
};

const observations = [
  "Patient reports a mild headache.",
  "Patient reports a cough.",
  "Patient reports tiredness.",
  "Patient reports ankle discomfort.",
  "Patient attended a follow-up visit.",
];
const followUps = [
  "Symptoms were recorded for review.",
  "Previous visit notes were reviewed.",
  "A follow-up appointment was discussed.",
  "No new concerns were reported during the visit.",
  "The consultation summary was updated.",
];

describe("Doctor Save Notes: Encrypt and decrypt 15 random sample notes", () => {
  for (let input = 1; input <= 15; input += 1) {
    // The input number keeps notes unique; random sentences vary each run.
    const note = `QA note ${input}: ${observations[randomInt(observations.length)]} ${followUps[randomInt(followUps.length)]}`;

    it(`Input ${input}: The saved clinical note is encrypted and the Doctor can read the original note again.`, async (t) => {
      resetContext(doctor, [appointment]);

      // This is the same request body sent by the Doctor's Save Notes button.
      const response = await PATCH(new Request(`http://localhost/api/appointments/${appointment.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes: note }),
      }), { params: Promise.resolve({ id: appointment.id }) });

      assert.equal(response.status, 200, "The Save Notes request should succeed.");
      const saved = await response.json();
      assert.equal(saved.ok, true);

      // Inspect what the API actually wrote to storage, not a separate encryption call.
      const encrypted = context.rows[0].notes_encrypted;
      assert.match(encrypted, /^enc:v2:/, "Storage should contain an encrypted note.");
      assert.notEqual(encrypted, note, "Storage should not contain the original plaintext note.");
      assert.ok(!encrypted.includes(note), "The ciphertext should not expose the original note.");
      assert.equal(saved.appointment.notesEncrypted, encrypted);

      const decrypted = decryptNotes(encrypted);
      assert.equal(decrypted, note, "Decryption should recover the exact original note.");
      assert.equal(saved.appointment.notes, note, "The save response should show the note to the Doctor.");

      // Read the saved record again, as the Doctor portal does when refreshing.
      const readResponse = await GET();
      assert.equal(readResponse.status, 200);
      const loaded = await readResponse.json();
      assert.equal(loaded.appointments.length, 1);
      assert.equal(loaded.appointments[0].notesEncrypted, encrypted);
      assert.equal(loaded.appointments[0].notes, note, "The Doctor should see the same note after reading it again.");

      t.diagnostic(`Original clinical note: ${note}`);
      t.diagnostic(`Encrypted value saved in test storage: ${encrypted}`);
      t.diagnostic(`Decrypted clinical note: ${decrypted}`);
      t.diagnostic("PASS: The note was saved as ciphertext, decrypted correctly, and read back by the Doctor.");
    });
  }
});
