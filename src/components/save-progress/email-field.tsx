import { useId } from "react";

import { SAVE_COPY } from "./copy";

interface EmailFieldProps {
  value: string;
  onChange: (value: string) => void;
}

/** Round 5 `.save label` and `.field`. */
export function EmailField({ value, onChange }: EmailFieldProps) {
  const id = useId();
  return (
    <>
      <label htmlFor={id} className="text-ink-2 mt-3 text-left text-sm font-semibold">
        {SAVE_COPY.emailLabel}
      </label>
      <input
        id={id}
        type="email"
        inputMode="email"
        autoComplete="email"
        required
        placeholder={SAVE_COPY.emailPlaceholder}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
        }}
        className="border-rule focus:border-brand placeholder:text-ink-3 w-full rounded-md border-2 bg-transparent px-4 py-3.5 text-lg outline-none"
      />
    </>
  );
}
