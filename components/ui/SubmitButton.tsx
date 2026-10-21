"use client";

import { useId } from "react";
import { useFormStatus } from "react-dom";
import Spinner from "./Spinner";

type Props = React.ComponentProps<"button"> & { pendingText?: string };

// Submit button for server actions / next/form: disables while the form is pending, and the button that was
// clicked shows a spinner. Several buttons per form use `formAction`; React builds the FormData with the
// submitter, so `_submit` tells them apart. Single-button forms skip it (it would end up in GET URLs).
export default function SubmitButton({ pendingText, children, className = "", ...props }: Props) {
  const id = useId();
  const { pending, data } = useFormStatus();
  const multi = props.formAction !== undefined;
  const active = pending && (!multi || data?.get("_submit") === id);
  return (
    <button
      {...props}
      {...(multi && { name: "_submit", value: id })}
      disabled={pending}
      className={`flex items-center justify-center gap-2 disabled:opacity-60 ${className}`}
    >
      {active && <Spinner />}
      {active && pendingText ? pendingText : children}
    </button>
  );
}
