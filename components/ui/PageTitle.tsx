// Page heading for app screens, in the home page's voice: the gothic set large and tight, one plain sentence in the
// reading serif under it. No eyebrow label above (taste-skill house rule) — put that information in the sentence.
export const titleClass = "font-display text-[clamp(2.25rem,1.6rem+2.6vw,3.5rem)] leading-[0.95] font-extrabold tracking-[-0.035em] text-ink";

export default function PageTitle({ title, lead }: { title: React.ReactNode; lead?: React.ReactNode }) {
  return (
    <header className="space-y-4">
      <h1 className={titleClass}>{title}</h1>
      {lead && <div className="prose-serif max-w-[52ch] text-lg leading-7 text-ink">{lead}</div>}
    </header>
  );
}
