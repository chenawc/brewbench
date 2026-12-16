import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/**
 * A text field with our own dropdown of known values: opens on click or with the arrow, filters as you
 * type, and still accepts anything typed. (The browser's datalist is too easy to miss, and Safari hides it.)
 */
export function SuggestField({
  label,
  value,
  onChange,
  onBlur,
  options,
  placeholder,
  className,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  onBlur?: () => void;
  options: Array<{ value: string; hint?: string }>;
  placeholder?: string;
  className?: string;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const q = fold(value);
  // Show everything when the field holds an exact match, so the user can switch to another.
  const exact = options.some((o) => fold(o.value) === q);
  const shown = (q && !exact ? options.filter((o) => fold(`${o.value} ${o.hint ?? ""}`).includes(q)) : options).slice(0, 60);

  const pick = (v: string) => {
    onChange(v);
    setOpen(false);
    setActive(-1);
  };

  return (
    <div className="relative space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          className={cn(className, "pr-8")}
          value={value}
          placeholder={placeholder}
          autoComplete="off"
          required
          role="combobox"
          aria-expanded={open && shown.length > 0}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onBlur={() => {
            setOpen(false);
            onBlur?.();
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setOpen(true);
              setActive((a) => Math.min(a + 1, shown.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(a - 1, 0));
            } else if (e.key === "Enter" && open && active >= 0 && shown[active]) {
              e.preventDefault();
              pick(shown[active].value);
            } else if (e.key === "Escape" && open) {
              e.preventDefault();
              e.stopPropagation(); // close the list, not the dialog
              setOpen(false);
            }
          }}
        />
        <button
          type="button"
          tabIndex={-1}
          aria-label={`Show ${label.toLowerCase()} options`}
          className="absolute inset-y-0 right-0 flex w-8 items-center justify-center text-roast"
          // mousedown, so the input keeps focus and the list doesn't close and reopen
          onMouseDown={(e) => {
            e.preventDefault();
            setOpen((o) => !o);
            (e.currentTarget.previousElementSibling as HTMLInputElement | null)?.focus();
          }}
        >
          <ChevronDown size={16} aria-hidden />
        </button>
      </div>
      {open && shown.length > 0 && (
        <ul
          id={`${id}-list`}
          role="listbox"
          className="absolute left-0 right-0 z-20 mt-1 max-h-60 overflow-y-auto rounded-md border border-oat bg-white py-1 text-sm shadow-lg dark:bg-espresso"
        >
          {shown.map((o, n) => (
            <li
              key={`${o.value}|${o.hint ?? ""}`}
              role="option"
              aria-selected={n === active}
              className={cn("flex cursor-pointer items-baseline justify-between gap-3 px-3 py-1.5 hover:bg-oat", n === active && "bg-oat")}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(o.value);
              }}
            >
              <span>{o.value}</span>
              {o.hint && <span className="text-xs text-roast">{o.hint}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
