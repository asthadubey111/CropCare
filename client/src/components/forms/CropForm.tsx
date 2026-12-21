import { useState } from 'react';
import type { FormEvent } from 'react';
import { CROP_TYPES, cropDefinition } from '@cropcare/shared';
import type { Crop, CropType } from '@cropcare/shared';
import { api, errorMessage } from '../../api/client';
import { todayIsoDate } from '../../lib/format';
import { Field } from './Field';
import { InlineError } from '../ui/StateViews';

interface CropFormProps {
  farmId: string;
  onCreated: (crop: Crop) => void;
  onCancel?: () => void;
}

export function CropForm({ farmId, onCreated, onCancel }: CropFormProps) {
  const [cropType, setCropType] = useState<CropType>('tomato');
  const [variety, setVariety] = useState('');
  const [plantingDate, setPlantingDate] = useState(todayIsoDate());
  const [area, setArea] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const hectares = Number(area);
    if (!Number.isFinite(hectares) || hectares < 0.01) {
      setError('Enter the crop area in hectares (at least 0.01).');
      return;
    }
    if (!plantingDate) {
      setError('Choose the planting or transplanting date.');
      return;
    }

    setSaving(true);
    try {
      const { crop } = await api.crops.create({
        farmId,
        cropType,
        variety: variety.trim(),
        plantingDate,
        areaHectares: hectares,
      });
      onCreated(crop);
    } catch (submitError) {
      setError(errorMessage(submitError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="form-card" onSubmit={handleSubmit} noValidate>
      <fieldset className="choice-fieldset">
        <legend className="field-label">Crop</legend>
        <div className="crop-type-grid">
          {CROP_TYPES.map((type) => {
            const definition = cropDefinition(type);
            return (
              <button
                key={type}
                type="button"
                className={`crop-type-card${cropType === type ? ' selected' : ''}`}
                onClick={() => setCropType(type)}
                aria-pressed={cropType === type}
              >
                <span className="crop-type-emoji" aria-hidden="true">
                  {definition.emoji}
                </span>
                <strong>{definition.label}</strong>
                <span>{definition.description}</span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="form-grid">
        <Field label="Variety" htmlFor="crop-variety" hint="Optional, but useful for comparisons.">
          <input
            id="crop-variety"
            className="input"
            value={variety}
            onChange={(event) => setVariety(event.target.value)}
            maxLength={80}
            placeholder="e.g. VA-3"
          />
        </Field>

        <Field label="Planting date" htmlFor="crop-planting-date" required>
          <input
            id="crop-planting-date"
            className="input"
            type="date"
            value={plantingDate}
            max={todayIsoDate()}
            onChange={(event) => setPlantingDate(event.target.value)}
          />
        </Field>

        <Field label="Crop area (hectares)" htmlFor="crop-area" required>
          <input
            id="crop-area"
            className="input"
            type="number"
            inputMode="decimal"
            min="0.01"
            step="0.01"
            value={area}
            onChange={(event) => setArea(event.target.value)}
            placeholder="e.g. 0.35"
          />
        </Field>
      </div>

      {error && <InlineError message={error} />}

      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? 'Adding crop…' : 'Add crop'}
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
