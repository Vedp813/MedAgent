import { redirect } from "next/navigation";
import { ChatProvider } from "@/components/chat/ChatProvider";
import { latestChat } from "@/lib/ai/chat";
import { createClient, getUser } from "@/lib/supabase/server";
import { tierOf } from "@/lib/tiers";

// Signed-in area (route group, no URL prefix): /ask and /account. Switching between them only re-renders the page
// below (loading.tsx shows meanwhile).
// ChatProvider is here, not in the Ask page, so the conversation survives tab switches.
export default async function MemberLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser();
  if (!user) redirect("/login");
  const chat = await latestChat(await createClient());

  return (
    <>
      <main className="container space-y-(--space-lg) pt-(--space-lg) pb-24 sm:pb-(--space-xl)">
        <ChatProvider userId={user.id} tier={tierOf(user)} initial={chat}>
          {children}
        </ChatProvider>
      </main>
    </>
  );
}
