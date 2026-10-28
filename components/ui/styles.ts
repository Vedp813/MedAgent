// Shared class strings for the design system (tokens live in app/globals.css). Used by the components in this folder
// and by links that need to look like buttons.

export const card = "rounded-[16px] border border-line bg-surface";

// The motif (taste-skill direction "One motif"): the capsule from the logo, half solid and half outline — the gap
// between what you paid and what you should pay. Buttons are capsules; the hero stage and the CTA take its ends.

export type ButtonVariant = "primary" | "secondary" | "ghost";

const VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-brand text-on-brand hover:brightness-110",
  secondary: "border border-line-strong text-ink hover:bg-surface-2",
  ghost: "text-ink hover:bg-surface-2",
};

// Min 44px tall (h-11) for tap targets; `full` = full width on phones, natural width from sm up.
export function buttonClass(variant: ButtonVariant = "primary", { size = "md", full = false }: { size?: "sm" | "md"; full?: boolean } = {}) {
  return [
    "press inline-flex items-center justify-center gap-2 rounded-full font-semibold",
    "disabled:cursor-not-allowed disabled:opacity-60",
    size === "md" ? "h-12 px-5 text-base" : "h-11 px-4 text-sm",
    full ? "w-full sm:w-auto" : "",
    VARIANTS[variant],
  ].join(" ");
}
