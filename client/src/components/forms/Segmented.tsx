import type { Choice } from '@cropcare/shared';

interface SegmentedProps<T extends string> {
  legend: string;
  hint?: string;
  value: T;
  options: Choice<T>[];
  onChange: (value: T) => void;
}

export function Segmented<T extends string>({
  legend,
  hint,
  value,
  options,
  onChange,
}: SegmentedProps<T>) {
  return (
    <fieldset className="choice-fieldset">
      <legend className="field-label">{legend}</legend>
      {hint && <p className="field-hint">{hint}</p>}
      <div className="choice-grid">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            className={`choice${value === option.value ? ' selected' : ''}`}
            onClick={() => onChange(option.value)}
            aria-pressed={value === option.value}
          >
            <span className="choice-label">{option.label}</span>
            {option.hint && <span className="choice-hint">{option.hint}</span>}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
