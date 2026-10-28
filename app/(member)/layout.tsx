import { redirect } from "next/navigation";
import { ChatProvider } from "@/components/chat/ChatProvider";
import Navbar from "@/components/nav/Navbar";
import { latestChat } from "@/lib/ai/chat";
import { createClient, getUser } from "@/lib/supabase/server";
import { tierOf } from "@/lib/tiers";

// Shared by every dashboard tab, so switching tabs only re-renders the page below (loading.tsx shows meanwhile).
// ChatProvider is here, not in the Ask page, so the conversation survives tab switches.
export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  const user = await getUser();
  if (!user) redirect("/login");
  const chat = await latestChat(await createClient());

  return (
    <>
      <Navbar email={user.email ?? ""} />
      <main className="mx-auto w-full max-w-5xl space-y-6 px-4 pt-6 pb-24 sm:px-6 sm:pb-10">
        <ChatProvider userId={user.id} tier={tierOf(user)} initial={chat}>
          {children}
        </ChatProvider>
      </main>
    </>
  );
}
