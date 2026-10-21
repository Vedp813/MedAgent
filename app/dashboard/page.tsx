import ChatPanel from "@/components/chat/ChatPanel";

// The chat is the whole page: exactly the screen height minus the navbar (4rem) and the layout's padding
// (pt-6 + pb-24 on phones, which clears the bottom tab bar; pt-6 + pb-10 wider) and its 0.5px border (1px), so only
// the messages scroll.
export default function Ask() {
  return (
    <div className="mx-auto h-[calc(100dvh-11.5rem-1px)] min-h-96 max-w-3xl sm:h-[calc(100dvh-8rem-1px)]">
      <ChatPanel fill suggestions={["How much is generic Lipitor?", "Pharmacies near 90007", "What is my deductible?", "What is prior authorization?"]} />
    </div>
  );
}
