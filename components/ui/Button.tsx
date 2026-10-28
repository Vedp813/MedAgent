import Link from "next/link";
import Spinner from "./Spinner";
import { buttonClass, type ButtonVariant } from "./styles";

type Common = { variant?: ButtonVariant; size?: "sm" | "md"; full?: boolean };

export function Button({
  variant,
  size,
  full,
  loading = false,
  className = "",
  children,
  ...props
}: Common & { loading?: boolean } & React.ComponentProps<"button">) {
  return (
    <button {...props} disabled={props.disabled || loading} aria-busy={loading || undefined} className={`${buttonClass(variant, { size, full })} ${className}`}>
      {loading && <Spinner />}
      {children}
    </button>
  );
}

// A link that looks like a button (navigation, anchors, external directions).
export function ButtonLink({ variant, size, full, className = "", ...props }: Common & React.ComponentProps<typeof Link>) {
  return <Link {...props} className={`${buttonClass(variant, { size, full })} ${className}`} />;
}
