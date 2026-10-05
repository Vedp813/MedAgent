import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { lookupDrug } from "@/lib/services/DrugPricingService";

const Query = z.object({
  name: z.string().trim().min(2).max(60).regex(/^[\p{L}\d .,'()/-]+$/u),
  quantity: z.coerce.number().int().min(1).max(1000).default(30),
});

// GET /api/drugs?name=lipitor&quantity=30
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const query = Query.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!query.success) return NextResponse.json({ error: "Enter a drug name (2–60 letters)" }, { status: 400 });

  try {
    const result = await lookupDrug(query.data.name, query.data.quantity);
    if (!result) return NextResponse.json({ error: `We couldn't find "${query.data.name}"` }, { status: 404 });

    await supabase.from("audit_log").insert({ action: "DRUG_SEARCH", ip_address: request.headers.get("x-forwarded-for") });
    return NextResponse.json(result);
  } catch (e) {
    console.error("drug lookup failed", e);
    return NextResponse.json({ error: "Drug price service is unavailable. Try again shortly." }, { status: 502 });
  }
}
