import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { EOBFields, extractEOB } from "@/lib/services/EOBParser";
import { tierOf } from "@/lib/tiers";

const toRow = (f: EOBFields) => ({
  extracted_data: f,
  plan_name: f.planName,
  deductible_total: f.deductibleTotal,
  deductible_met: f.deductibleMet,
  oop_max: f.oopMax,
  oop_met: f.oopMet,
  formulary_tier: f.formularyTier,
  plan_year: f.planYear,
});

async function authed() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return { supabase, user: data.user };
}

// EOB parsing is a Plus (Tier 2) feature — enforced here, not just hidden in the UI.
const plusRequired = () => NextResponse.json({ error: "EOB upload is part of MedAgent Plus.", upgrade: true }, { status: 403 });

// POST { storagePath } — the PDF is already in the private 'eobs' bucket (uploaded by the browser).
// Extract fields, save them, return them for the user to confirm.
export async function POST(request: NextRequest) {
  const { supabase, user } = await authed();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = z.object({ storagePath: z.string().regex(/^[\w-]+\/[\w-]+\.pdf$/) }).safeParse(await request.json());
  if (!body.success || !body.data.storagePath.startsWith(`${user.id}/`)) {
    return NextResponse.json({ error: "Invalid storage path" }, { status: 400 });
  }
  const { storagePath } = body.data;
  // Data minimization (Phase 11): the PDF is deleted as soon as we've read it — whatever happens next.
  // Only the structured fields are kept. A Free user's upload is deleted unread.
  const removePdf = () => supabase.storage.from("eobs").remove([storagePath]);
  if (tierOf(user) !== "plus") {
    await removePdf();
    return plusRequired();
  }

  const { data: file, error: downloadError } = await supabase.storage.from("eobs").download(storagePath);
  if (downloadError) return NextResponse.json({ error: "File not found" }, { status: 404 });

  let fields: EOBFields;
  try {
    fields = await extractEOB(new Uint8Array(await file.arrayBuffer()));
  } catch {
    return NextResponse.json({ error: "Could not read this PDF" }, { status: 422 });
  } finally {
    const { error } = await removePdf();
    if (!error) await supabase.from("audit_log").insert({ action: "EOB_FILE_DELETE", ip_address: request.headers.get("x-forwarded-for") });
  }

  const { data: row, error } = await supabase
    .from("eob_documents")
    .insert({ storage_path: storagePath, ...toRow(fields) })
    .select("id")
    .single();
  if (error) return NextResponse.json({ error: "Could not save" }, { status: 500 });

  await supabase.from("audit_log").insert({
    action: "EOB_WRITE",
    resource_id: row.id,
    ip_address: request.headers.get("x-forwarded-for"),
  });

  return NextResponse.json({ id: row.id, fields });
}

// PATCH { id, fields } — user confirmed or corrected the extracted fields.
export async function PATCH(request: NextRequest) {
  const { supabase, user } = await authed();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (tierOf(user) !== "plus") return plusRequired();

  const body = z.object({ id: z.uuid(), fields: EOBFields }).safeParse(await request.json());
  if (!body.success) return NextResponse.json({ error: "Invalid fields" }, { status: 400 });

  // RLS limits this to the user's own rows; .select() tells us whether a row was actually updated.
  const { data, error } = await supabase
    .from("eob_documents")
    .update(toRow(body.data.fields))
    .eq("id", body.data.id)
    .select("id");
  if (error || !data?.length) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await supabase.from("audit_log").insert({
    action: "EOB_WRITE",
    resource_id: body.data.id,
    ip_address: request.headers.get("x-forwarded-for"),
  });

  return NextResponse.json({ id: body.data.id, fields: body.data.fields });
}
