import { useState } from 'react';
import type { Units } from '@sourdough/core/settings';
import { NumField } from '@sourdough/ui/components';

const toShown = (c: number, units: Units) => Math.round((units === 'imperial' ? (c * 9) / 5 + 32 : c) * 10) / 10;
const toC = (n: number, units: Units) => (units === 'imperial' ? ((n - 32) * 5) / 9 : n);

/**
 * A temperature kept in °C and typed in the person's units. What is typed stays
 * as typed ("21." on the way to 21.5); a figure outside `min` to `max` °C is
 * reported as null, the same as an empty field.
 */
export function TempField({
  label,
  valueC,
  onChange,
  units,
  min,
  max,
  hint,
  placeholder,
}: {
  label: string;
  valueC: number | null;
  onChange: (c: number | null) => void;
  units: Units;
  min: number;
  max: number;
  hint?: string;
  placeholder?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const parse = (text: string): number | null => {
    const n = parseFloat(text);
    if (!Number.isFinite(n)) return null;
    const c = toC(n, units);
    return c >= min && c <= max ? c : null;
  };
  // The draft only stands while it still says what is stored: a reset or a change of units replaces it.
  const stands = draft !== null && parse(draft) === valueC;
  const outside = stands && draft !== '' && valueC === null;
  const suffix = units === 'imperial' ? '°F' : '°C';
  return (
    <NumField
      label={label}
      value={stands ? draft : valueC === null ? '' : String(toShown(valueC, units))}
      suffix={suffix}
      placeholder={placeholder}
      hint={outside ? `Not used: enter a temperature from ${toShown(min, units)} to ${toShown(max, units)} ${suffix}.` : hint}
      onChange={(v) => {
        setDraft(v);
        onChange(parse(v));
      }}
    />
  );
}
