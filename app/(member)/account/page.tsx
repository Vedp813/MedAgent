import Notice from "@/components/ui/Notice";
import PageTitle from "@/components/ui/PageTitle";
import SubmitButton from "@/components/ui/SubmitButton";
import { buttonClass } from "@/components/ui/styles";
import { deleteAccount } from "../actions";

export default async function Account({ searchParams }: PageProps<"/account">) {
  const { error } = await searchParams;

  return (
    <div className="max-w-3xl space-y-(--space-2xl)">
      <PageTitle
        title="Your data"
        lead="Your insurance and EOBs are stored encrypted, documents are never kept, and you can take everything with you or delete it."
      />
      {typeof error === "string" && <Notice tone="danger">{error}</Notice>}

      <section aria-labelledby="download-title" className="space-y-(--space-md) border-t border-line pt-(--space-xl)">
        <h2 id="download-title" className="text-(length:--text-title) text-ink">Download everything</h2>
        <p className="prose-serif text-base leading-7 text-ink">
          One file with your account, plan, EOB statements, chats and activity log, readable by you.
        </p>
        <a href="/api/account/export" className={buttonClass("secondary")}>
          Download my data
        </a>
      </section>

      <section aria-labelledby="delete-title" className="space-y-(--space-md) border-t border-line pt-(--space-xl)">
        <h2 id="delete-title" className="text-(length:--text-title) text-coral">Delete your account</h2>
        <p className="prose-serif text-base leading-7 text-ink">
          Removes your login, plan, EOBs, chats and price checks. This can&apos;t be undone.
        </p>
        <form action={deleteAccount} className="flex max-w-xl flex-col gap-(--space-sm) sm:flex-row">
          <label className="flex-1">
            <span className="sr-only">Type DELETE to confirm</span>
            <input
              name="confirm"
              placeholder="Type DELETE to confirm"
              autoComplete="off"
              className="h-12 w-full rounded-control border border-line-strong bg-surface-2 px-4 text-base text-ink placeholder:text-faint focus-visible:-outline-offset-2"
            />
          </label>
          <SubmitButton pendingText="Deleting…" className="h-12 rounded-full bg-coral px-6 font-semibold text-on-coral">
            Delete account and data
          </SubmitButton>
        </form>
      </section>
    </div>
  );
}
