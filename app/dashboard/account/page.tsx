import Notice from "@/components/ui/Notice";
import SubmitButton from "@/components/ui/SubmitButton";
import { deleteAccount } from "../actions";

export default async function Account({ searchParams }: PageProps<"/dashboard/account">) {
  const { error } = await searchParams;

  return (
    <section className="max-w-3xl space-y-3 rounded-xl border-[0.5px] border-gray-300 bg-white p-4">
      <h1 className="font-medium">Your data</h1>
      {typeof error === "string" && <Notice tone="danger">{error}</Notice>}
      <p className="text-sm text-gray-600">
        EOB PDFs are deleted as soon as we&apos;ve read them; only the plan numbers are kept. You can download or delete everything.
      </p>
      <a href="/api/account/export" className="flex h-11 w-fit items-center rounded-lg border-[0.5px] border-gray-300 px-4 text-sm">
        Download my data
      </a>
      <form action={deleteAccount} className="flex flex-col gap-2 border-t-[0.5px] border-gray-200 pt-3 sm:flex-row">
        <label className="flex-1">
          <span className="sr-only">Type DELETE to confirm</span>
          <input
            name="confirm"
            placeholder="Type DELETE to delete your account"
            autoComplete="off"
            className="h-11 w-full rounded-lg border-[0.5px] border-gray-300 px-3 text-base outline-none focus:border-teal"
          />
        </label>
        <SubmitButton pendingText="Deleting…" className="h-11 rounded-lg bg-danger-bg px-4 text-sm font-medium text-danger">
          Delete account and data
        </SubmitButton>
      </form>
    </section>
  );
}
