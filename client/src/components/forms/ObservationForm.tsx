import { useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CROP_DEFINITIONS,
  IRRIGATION_CHOICES,
  RAINFALL_CHOICES,
  SEVERITY_CHOICES,
  SOIL_MOISTURE_CHOICES,
  cropDefinition,
} from '@cropcare/shared';
import type {
  Crop,
  IrrigationStatus,
  RainfallAmount,
  Severity,
  SoilMoisture,
  SymptomGroup,
} from '@cropcare/shared';
import { api, errorMessage } from '../../api/client';
import { prepareImage } from '../../lib/image';
import {
  dateTimeLocalToIso,
  daysSince,
  formatArea,
  toDateTimeLocalValue,
} from '../../lib/format';
import { Field } from './Field';
import { Segmented } from './Segmented';
import { InlineError } from '../ui/StateViews';
import { CameraIcon, CheckIcon, InfoIcon, TrashIcon } from '../ui/Icons';

const GROUP_LABELS: Record<SymptomGroup, string> = {
  leaf: 'Leaves',
  stem: 'Stem',
  fruit: 'Fruit or grain',
  growth: 'Growth and water',
  pest: 'Pests',
  soil: 'Soil',
};

const MAX_SYMPTOMS = 10;

export function ObservationForm({ crop }: { crop: Crop }) {
  const navigate = useNavigate();
  const definition = cropDefinition(crop.cropType);

  const [observedAt, setObservedAt] = useState(toDateTimeLocalValue());
  const [growthStage, setGrowthStage] = useState('');
  const [selected, setSelected] = useState<Record<string, Severity>>({});
  const [irrigation, setIrrigation] = useState<IrrigationStatus>('unknown');
  const [rainfall, setRainfall] = useState<RainfallAmount>('unknown');
  const [soilMoisture, setSoilMoisture] = useState<SoilMoisture>('unknown');
  const [pestSighted, setPestSighted] = useState(false);
  const [notes, setNotes] = useState('');
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [imageName, setImageName] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [preparingImage, setPreparingImage] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const selectedCount = Object.keys(selected).length;

  const groups = (Object.keys(GROUP_LABELS) as SymptomGroup[])
    .map((group) => ({
      group,
      label: GROUP_LABELS[group],
      symptoms: definition.symptoms.filter((symptom) => symptom.group === group),
    }))
    .filter((entry) => entry.symptoms.length > 0);

  function toggleSymptom(code: string) {
    setError(null);
    setSelected((current) => {
      if (current[code]) {
        const next = { ...current };
        delete next[code];
        return next;
      }
      if (Object.keys(current).length >= MAX_SYMPTOMS) return current;
      return { ...current, [code]: 'moderate' };
    });
  }

  function setSeverity(code: string, severity: Severity) {
    setSelected((current) => ({ ...current, [code]: severity }));
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setImageError(null);
    setPreparingImage(true);
    try {
      const dataUrl = await prepareImage(file);
      setImageDataUrl(dataUrl);
      setImageName(file.name);
    } catch (prepareError) {
      setImageError(errorMessage(prepareError));
    } finally {
      setPreparingImage(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!growthStage) {
      setError('Select the crop growth stage.');
      return;
    }
    const symptoms = Object.entries(selected).map(([code, severity]) => ({ code, severity }));
    if (symptoms.length === 0) {
      setError('Select at least one symptom you can see.');
      return;
    }

    let observedAtIso: string;
    try {
      observedAtIso = dateTimeLocalToIso(observedAt);
    } catch {
      setError('Enter a valid observation date and time.');
      return;
    }
    if (Number.isNaN(Date.parse(observedAtIso))) {
      setError('Enter a valid observation date and time.');
      return;
    }
    if (Date.parse(observedAtIso) > Date.now() + 5 * 60 * 1000) {
      setError('The observation time cannot be in the future.');
      return;
    }

    setSaving(true);
    try {
      let imagePath: string | null = null;
      if (imageDataUrl) {
        const uploaded = await api.uploads.image({
          dataUrl: imageDataUrl,
          filename: imageName ?? undefined,
        });
        imagePath = uploaded.imagePath;
      }

      const { observation } = await api.observations.create({
        cropId: crop.id,
        observedAt: observedAtIso,
        growthStage,
        symptoms,
        context: { irrigation, rainfall, soilMoisture, pestSighted },
        notes: notes.trim(),
        imagePath,
      });

      navigate(`/observations/${observation.id}`, { replace: true });
    } catch (submitError) {
      setError(errorMessage(submitError));
      setSaving(false);
    }
  }

  return (
    <div className="form-layout">
      <form className="observation-form" onSubmit={handleSubmit} noValidate>
        <div className="crop-context-banner">
          <span className="crop-context-emoji" aria-hidden="true">
            {definition.emoji}
          </span>
          <div>
            <strong>{definition.label}</strong>
            <span>
              {crop.variety ? `${crop.variety} · ` : ''}
              {formatArea(crop.areaHectares)} · planted {daysSince(crop.plantingDate)} days ago
            </span>
          </div>
        </div>

        <section className="form-section">
          <div className="form-section-head">
            <span className="step-number">1</span>
            <div>
              <h2>When and where in the season</h2>
              <p className="muted small">
                Record the time you actually inspected the crop, not when you are entering it.
              </p>
            </div>
          </div>

          <div className="form-grid">
            <Field label="Observed at" htmlFor="observed-at" required>
              <input
                id="observed-at"
                className="input"
                type="datetime-local"
                value={observedAt}
                max={toDateTimeLocalValue()}
                onChange={(event) => setObservedAt(event.target.value)}
              />
            </Field>

            <Field
              label="Growth stage"
              htmlFor="growth-stage"
              hint={definition.stages.map((stage) => stage.label).join(' · ')}
              required
            >
              <select
                id="growth-stage"
                className="select"
                value={growthStage}
                onChange={(event) => setGrowthStage(event.target.value)}
              >
                <option value="">Select a growth stage…</option>
                {definition.stages.map((stage) => (
                  <option key={stage.value} value={stage.value}>
                    {stage.label}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </section>

        <section className="form-section">
          <div className="form-section-head">
            <span className="step-number">2</span>
            <div>
              <h2>What can you see?</h2>
              <p className="muted small">
                Select every symptom that is present, then rate how severe it looks on the
                affected plants. Symptoms drive the score; field conditions add context.
              </p>
            </div>
            <span className={`count-chip${selectedCount === MAX_SYMPTOMS ? ' at-limit' : ''}`}>
              {selectedCount}/{MAX_SYMPTOMS}
            </span>
          </div>

          {groups.map((entry) => (
            <fieldset className="symptom-group" key={entry.group}>
              <legend>{entry.label}</legend>
              <div className="symptom-grid">
                {entry.symptoms.map((symptom) => {
                  const severity = selected[symptom.code];
                  const isSelected = Boolean(severity);
                  const atLimit = selectedCount >= MAX_SYMPTOMS && !isSelected;

                  return (
                    <div
                      className={`symptom-option${isSelected ? ' selected' : ''}`}
                      key={symptom.code}
                    >
                      <label className={`symptom-toggle${atLimit ? ' disabled' : ''}`}>
                        <input
                          type="checkbox"
                          checked={isSelected}
                          disabled={atLimit}
                          onChange={() => toggleSymptom(symptom.code)}
                        />
                        <span className="symptom-check" aria-hidden="true">
                          {isSelected && <CheckIcon size={13} />}
                        </span>
                        <span className="symptom-text">
                          <strong>{symptom.label}</strong>
                          <span>{symptom.description}</span>
                        </span>
                      </label>

                      {severity && (
                        <div
                          className="severity-picker"
                          role="group"
                          aria-label={`Severity for ${symptom.label}`}
                        >
                          {SEVERITY_CHOICES.map((choice) => (
                            <button
                              key={choice.value}
                              type="button"
                              className={`severity-btn${
                                severity === choice.value ? ' selected' : ''
                              }`}
                              onClick={() => setSeverity(symptom.code, choice.value)}
                              aria-pressed={severity === choice.value}
                              title={choice.hint}
                            >
                              {choice.label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </fieldset>
          ))}
        </section>

        <section className="form-section">
          <div className="form-section-head">
            <span className="step-number">3</span>
            <div>
              <h2>Field conditions</h2>
              <p className="muted small">
                “Not sure” is a valid answer. Missing context lowers confidence but is never
                filled in for you.
              </p>
            </div>
          </div>

          <div className="condition-grid">
            <Segmented
              legend="Irrigation"
              value={irrigation}
              options={IRRIGATION_CHOICES}
              onChange={setIrrigation}
            />
            <Segmented
              legend="Rain in the last 7 days"
              value={rainfall}
              options={RAINFALL_CHOICES}
              onChange={setRainfall}
            />
            <Segmented
              legend="Soil moisture at root depth"
              value={soilMoisture}
              options={SOIL_MOISTURE_CHOICES}
              onChange={setSoilMoisture}
            />
          </div>

          <label className="switch-field">
            <input
              type="checkbox"
              checked={pestSighted}
              onChange={(event) => setPestSighted(event.target.checked)}
            />
            <span className="switch-track" aria-hidden="true">
              <span className="switch-thumb" />
            </span>
            <span>
              <strong>Pests or insects seen</strong>
              <span>Turn on if you saw the pest itself, not only the damage.</span>
            </span>
          </label>
        </section>

        <section className="form-section">
          <div className="form-section-head">
            <span className="step-number">4</span>
            <div>
              <h2>Notes and photo</h2>
              <p className="muted small">
                Both are optional. A photo helps you compare the same plant later; notes help
                you remember what changed.
              </p>
            </div>
          </div>

          <Field
            label="Field notes"
            htmlFor="observation-notes"
            hint={`${notes.length}/1000 characters`}
          >
            <textarea
              id="observation-notes"
              className="textarea"
              rows={4}
              maxLength={1000}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="e.g. Spots mostly on older leaves in the shaded row; new growth looks cleaner."
            />
          </Field>

          {imageDataUrl ? (
            <div className="upload-preview">
              <img src={imageDataUrl} alt="Preview of the selected observation" />
              <div className="upload-preview-info">
                <strong>{imageName ?? 'Observation photo'}</strong>
                <span className="muted small">
                  Downscaled before upload. Stored with this observation only.
                </span>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setImageDataUrl(null);
                    setImageName(null);
                  }}
                >
                  <TrashIcon size={15} />
                  Remove photo
                </button>
              </div>
            </div>
          ) : (
            <label className={`upload-box${preparingImage ? ' busy' : ''}`}>
              <CameraIcon size={22} />
              <strong>{preparingImage ? 'Preparing photo…' : 'Add a photo'}</strong>
              <span>JPEG, PNG or WebP. Kept private to your account.</span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="sr-only"
                onChange={handleFileChange}
                disabled={preparingImage}
              />
            </label>
          )}
          {imageError && <InlineError message={imageError} />}
        </section>

        {error && <InlineError message={error} />}

        <div className="form-actions form-actions-sticky">
          <button type="submit" className="btn btn-primary" disabled={saving || preparingImage}>
            {saving ? 'Saving observation…' : 'Save and assess risk'}
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => navigate(`/crops/${crop.id}`)}
            disabled={saving}
          >
            Cancel
          </button>
        </div>
      </form>

      <aside className="form-aside">
        <div className="aside-card">
          <h2>What you will get</h2>
          <ul className="aside-list">
            <li>
              <CheckIcon size={16} />
              A preliminary <strong>risk category and score</strong>
            </li>
            <li>
              <CheckIcon size={16} />
              The exact <strong>indicators that contributed points</strong>
            </li>
            <li>
              <CheckIcon size={16} />
              Conservative <strong>next steps</strong>, not a diagnosis
            </li>
            <li>
              <CheckIcon size={16} />
              A saved entry in the crop&apos;s <strong>trend history</strong>
            </li>
          </ul>
          <p className="aside-note">
            <InfoIcon size={15} />
            The rules only use what you record. Two people recording the same field should get
            the same score.
          </p>
        </div>

        <div className="aside-card aside-card-soft">
          <h3>Crop rule set</h3>
          <p className="muted small">
            {CROP_DEFINITIONS[crop.cropType].label} observations are assessed with the{' '}
            {crop.cropType} strategy. Other crops use the generic fallback rules.
          </p>
        </div>
      </aside>
    </div>
  );
}
