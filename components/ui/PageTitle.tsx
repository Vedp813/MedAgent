// Page heading for app screens: the display face at the smaller display step, one plain sentence in the reading serif
// under it. No label above the heading: put that information in the sentence.
export const titleClass = "text-(length:--text-display-s) text-ink";

export default function PageTitle({ title, lead }: { title: React.ReactNode; lead?: React.ReactNode }) {
  return (
    <header className="space-y-(--space-md)">
      <h1 className={titleClass}>{title}</h1>
      {lead && <div className="prose-serif lead text-ink">{lead}</div>}
    </header>
  );
}
