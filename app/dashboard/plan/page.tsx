import EOBUpload from "@/components/search/EOBUpload";
import { getUser } from "@/lib/supabase/server";

// Your insurance plan details, read from an EOB. (Free vs Plus is switched off — see PLANS_ENABLED in lib/tiers.ts.)
export default async function Plan() {
  const user = (await getUser())!; // the layout already redirected logged-out users

  return (
    <section className="max-w-3xl space-y-3">
      <div>
        <h1 className="text-xl font-medium">Your plan details</h1>
        <p className="text-sm text-gray-600">
          Upload an EOB so price checks know your deductible and out-of-pocket max. You can also attach it in the chat.
        </p>
      </div>
      <EOBUpload userId={user.id} />
    </section>
  );
}
