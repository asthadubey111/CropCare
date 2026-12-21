import { useState } from 'react';
import type { FormEvent } from 'react';
import type { CreateFarmRequest, Farm } from '@cropcare/shared';
import { errorMessage } from '../../api/client';
import { Field } from './Field';
import { InlineError } from '../ui/StateViews';

interface FarmFormProps {
  initial?: Farm;
  submitLabel: string;
  onSubmit: (input: CreateFarmRequest) => Promise<void>;
  onCancel?: () => void;
}

export function FarmForm({ initial, submitLabel, onSubmit, onCancel }: FarmFormProps) {
  const [name, setName] = useState(initial?.name ?? '');
  const [district, setDistrict] = useState(initial?.district ?? '');
  const [village, setVillage] = useState(initial?.village ?? '');
  const [area, setArea] = useState(initial ? String(initial.areaHectares) : '');
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (name.trim().length < 2) {
      setError('Give the farm a name of at least 2 characters.');
      return;
    }
    if (district.trim().length < 2) {
      setError('Enter the district or region.');
      return;
    }
    const hectares = Number(area);
    if (!Number.isFinite(hectares) || hectares < 0.01) {
      setError('Enter the farm area in hectares (at least 0.01).');
      return;
    }

    setSaving(true);
    try {
      await onSubmit({
        name: name.trim(),
        district: district.trim(),
        village: village.trim(),
        areaHectares: hectares,
        notes: notes.trim(),
      });
    } catch (submitError) {
      setError(errorMessage(submitError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="form-card" onSubmit={handleSubmit} noValidate>
      <div className="form-grid">
        <Field label="Farm name" htmlFor="farm-name" required>
          <input
            id="farm-name"
            className="input"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={80}
            placeholder="e.g. Kuttanad Riverside Plot"
            autoComplete="off"
          />
        </Field>

        <Field label="District or region" htmlFor="farm-district" required>
          <input
            id="farm-district"
            className="input"
            value={district}
            onChange={(event) => setDistrict(event.target.value)}
            maxLength={80}
            placeholder="e.g. Alappuzha"
            autoComplete="address-level2"
          />
        </Field>

        <Field label="Village" htmlFor="farm-village" hint="Optional">
          <input
            id="farm-village"
            className="input"
            value={village}
            onChange={(event) => setVillage(event.target.value)}
            maxLength={80}
            placeholder="e.g. Ramankary"
            autoComplete="address-level3"
          />
        </Field>

        <Field label="Area (hectares)" htmlFor="farm-area" required>
          <input
            id="farm-area"
            className="input"
            type="number"
            inputMode="decimal"
            min="0.01"
            step="0.01"
            value={area}
            onChange={(event) => setArea(event.target.value)}
            placeholder="e.g. 1.2"
          />
        </Field>
      </div>

      <Field
        label="Notes"
        htmlFor="farm-notes"
        hint="Drainage, soil, sharing arrangements — anything that helps interpret observations."
      >
        <textarea
          id="farm-notes"
          className="textarea"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          maxLength={500}
          rows={3}
          placeholder="Optional"
        />
      </Field>

      {error && <InlineError message={error} />}

      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? 'Saving…' : submitLabel}
        </button>
        {onCancel && (
          <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={saving}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
