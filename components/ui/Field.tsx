// Large input (52px) with a label above and helper or error text below. `money` adds a "$" prefix and the decimal
// keypad. Works in server components (plain GET forms), so ids come from `name`, not useId.
type Props = { label: string; name: string; helper?: string; error?: string; optional?: boolean; money?: boolean } & React.ComponentProps<"input">;

export default function Field({ label, name, helper, error, optional, money, className = "", ...input }: Props) {
  const id = `field-${name}`;
  const hint = error ? `${id}-error` : helper ? `${id}-helper` : undefined;
  return (
    <div className={`space-y-1.5 ${className}`}>
      <label htmlFor={id} className="block text-sm font-medium text-ink">
        {label} {optional && <span className="font-normal text-faint">(optional)</span>}
      </label>
      <div className="relative">
        {money && <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-base text-muted">$</span>}
        <input
          id={id}
          name={name}
          aria-describedby={hint}
          aria-invalid={error ? true : undefined}
          {...(money && { type: "number", inputMode: "decimal" as const, step: 0.01, min: 0 })}
          {...input}
          className={`num h-13 w-full rounded-control border bg-surface-2 focus-visible:-outline-offset-2 text-base text-ink placeholder:text-faint transition-colors ${
            money ? "pr-4 pl-8" : "px-4"
          } ${error ? "border-coral" : "border-line-strong"}`}
        />
      </div>
      {error ? (
        <p id={hint} role="alert" className="text-sm text-coral">
          {error}
        </p>
      ) : (
        helper && (
          <p id={hint} className="text-sm text-muted">
            {helper}
          </p>
        )
      )}
    </div>
  );
}
