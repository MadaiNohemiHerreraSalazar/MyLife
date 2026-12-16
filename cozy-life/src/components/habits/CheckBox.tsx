import { Check } from "lucide-react";

export function CheckBox({
  checked,
  color,
  onChange,
  disabled,
  size = 22,
  label,
}: {
  checked: boolean;
  color: string;
  onChange: () => void;
  disabled?: boolean;
  size?: number;
  label?: string;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
      className="grid shrink-0 place-items-center rounded-md border-2 border-cocoa/40 transition disabled:cursor-not-allowed disabled:opacity-40"
      style={{
        width: size,
        height: size,
        background: checked ? color : "transparent",
        borderColor: checked ? color : undefined,
      }}
    >
      {checked && <Check size={size - 8} strokeWidth={3} className="text-white" />}
    </button>
  );
}