import Notice from "@/components/ui/Notice";
import PageTitle from "@/components/ui/PageTitle";
import SubmitButton from "@/components/ui/SubmitButton";
import { buttonClass } from "@/components/ui/styles";
import { deleteAccount } from "../actions";

export default async function Account({ searchParams }: PageProps<"/account">) {
  const { error } = await searchParams;

  return (
    <div className="max-w-3xl space-y-10">
      <PageTitle
        title="Your data"
        lead="Your insurance and EOBs are stored encrypted, documents are never kept, and you can take everything with you or delete it."
      />
      {typeof error === "string" && <Notice tone="danger">{error}</Notice>}

      <section className="space-y-4 rounded-[24px] bg-surface p-6">
        <h2 className="font-display text-2xl leading-7 font-extrabold tracking-[-0.02em] text-ink">Download everything</h2>
        <p className="prose-serif text-[17px] leading-7 text-ink">
          One file with your account, plan, EOB statements, chats and activity log, readable by you.
        </p>
        <a href="/api/account/export" className={buttonClass("secondary")}>
          Download my data
        </a>
      </section>

      <section className="space-y-4 rounded-[24px] bg-coral-soft p-6">
        <h2 className="font-display text-2xl leading-7 font-extrabold tracking-[-0.02em] text-ink">Delete your account</h2>
        <p className="prose-serif text-[17px] leading-7 text-ink">
          Removes your login, plan, EOBs, chats and price checks. This can&apos;t be undone.
        </p>
        <form action={deleteAccount} className="flex flex-col gap-3 sm:flex-row">
          <label className="flex-1">
            <span className="sr-only">Type DELETE to confirm</span>
            <input
              name="confirm"
              placeholder="Type DELETE to confirm"
              autoComplete="off"
              className="h-12 w-full rounded-full border border-transparent bg-surface px-5 text-base text-ink outline-none placeholder:text-faint focus:border-coral"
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
