import { Link } from 'react-router-dom';
import {
  DISCLAIMER,
  cropDefinition,
  isCropType,
} from '@cropcare/shared';
import { api } from '../api/client';
import { useResource } from '../hooks/useResource';
import { PageHeader } from '../components/ui/PageHeader';
import {
  AlertIcon,
  CheckIcon,
  InfoIcon,
  LeafIcon,
  ShieldIcon,
} from '../components/ui/Icons';

export function AboutPage() {
  const rules = useResource(() => api.ruleSet(), []);

  return (
    <div className="about">
      <PageHeader
        eyebrow="Method and limits"
        title="How CropCare Insight works"
        description="A transparent, rule-based early-warning system for crop health. This page explains the scoring method, what the result can and cannot tell you, and how to interpret the uncertainty."
        actions={
          <Link to="/dashboard" className="btn btn-secondary">
            Back to dashboard
          </Link>
        }
      />

      <section className="disclaimer-callout">
        <span className="disclaimer-mark">
          <AlertIcon size={22} />
        </span>
        <div>
          <h2>Not a diagnosis</h2>
          <p>{DISCLAIMER}</p>
          <p className="small">
            Use the score to decide where to look more closely and when to ask for help — never
            as the sole basis for a pesticide, fertilizer or destructive action.
          </p>
        </div>
      </section>

      <div className="prose-layout">
        <div className="prose">
          <section>
            <p className="eyebrow">Purpose</p>
            <h2>Turn observations into a visible warning, not a verdict</h2>
            <p>
              CropCare Insight is designed for small and marginal farmers who may not have
              immediate access to an agronomist. It records what a farmer can see — symptoms,
              severity, growth stage, water and pest context — and compares that pattern with
              crop-specific warning rules.
            </p>
            <p>
              The result is deliberately conservative. It tells you that a pattern is worth a
              closer look, which indicators contributed, and what information is missing. It
              does not name a pest or disease, recommend a chemical dose, or claim to replace a
              field inspection.
            </p>
          </section>

          <section>
            <p className="eyebrow">Scoring</p>
            <h2>From observation to risk score</h2>
            <div className="method-steps">
              <div>
                <span className="method-step-number">1</span>
                <div>
                  <h3>Match crop-specific rules</h3>
                  <p>
                    Each crop strategy holds a versioned set of rules. A rule can match a
                    symptom, a combination of symptoms and field conditions, or a change across
                    previous observations. The rule set is data, not hidden model weights.
                  </p>
                </div>
              </div>
              <div>
                <span className="method-step-number">2</span>
                <div>
                  <h3>Weight by severity</h3>
                  <p>
                    Every rule has a base weight between 0 and 1. Severity scales it: mild
                    counts 45%, moderate 75% and severe 100%. A severe result on a rule marked
                    for escalation raises the category to at least high risk.
                  </p>
                </div>
              </div>
              <div>
                <span className="method-step-number">3</span>
                <div>
                  <h3>Combine with a noisy-OR</h3>
                  <p>
                    Matched rules are combined as independent warning signals. The score is
                    100 × (1 − the product of each rule&apos;s remaining probability), so it
                    approaches 100 without exceeding it, and the marginal contribution of every
                    rule is shown and adds up exactly to the total.
                  </p>
                </div>
              </div>
              <div>
                <span className="method-step-number">4</span>
                <div>
                  <h3>Attach confidence and gaps</h3>
                  <p>
                    Unknown irrigation, rainfall, soil moisture or missing history are reported
                    as data gaps. More gaps means lower confidence. Nothing is imputed, and the
                    first observation can never score “good evidence” because there is no
                    earlier result to compare.
                  </p>
                </div>
              </div>
            </div>

            <div className="threshold-grid">
              <div className="threshold level-low">
                <strong>Low</strong>
                <span>0–24</span>
                <p>No strong pattern matched. Keep your normal monitoring schedule.</p>
              </div>
              <div className="threshold level-moderate">
                <strong>Moderate</strong>
                <span>25–49</span>
                <p>Some indicators matched. Inspect more closely and plan a follow-up.</p>
              </div>
              <div className="threshold level-high">
                <strong>High</strong>
                <span>50–74</span>
                <p>Several indicators matched. Inspect soon and arrange advice.</p>
              </div>
              <div className="threshold level-critical">
                <strong>Critical</strong>
                <span>75–100</span>
                <p>Strong warning pattern. Seek expert advice promptly and monitor daily.</p>
              </div>
            </div>
          </section>

          <section>
            <p className="eyebrow">Guidance</p>
            <h2>Why the advice is cautious</h2>
            <p>
              Guidance combines the risk category with the specific rules that matched. Items
              are deduplicated, prioritised (now, within 2–3 days, consult, monitor) and capped
              at seven. The text deliberately favours low-regret steps such as inspecting leaf
              undersides, checking drainage or marking affected plants.
            </p>
            <p>
              You will not find pesticide product names or dosage instructions in the
              guidance. Those decisions depend on local registration, resistance, protective
              equipment and a confirmed cause — all outside what this tool can know.
            </p>
          </section>

          <section>
            <p className="eyebrow">History</p>
            <h2>Trends compare your own records</h2>
            <p>
              A crop&apos;s report uses up to the latest twelve observations for the chart. It
              compares the average score of the earlier half of the series with the later half;
              a difference of at least six points is labelled improving or worsening, otherwise
              stable. Symptom and indicator frequencies show what keeps recurring.
            </p>
            <p>
              Trends are descriptive, not predictive. They cannot distinguish a real change in
              the crop from a change in who recorded it or how carefully symptoms were scored.
              Use notes and photos alongside the numbers.
            </p>
          </section>

          <section>
            <p className="eyebrow">Extensibility</p>
            <h2>Adding a crop without rewriting the engine</h2>
            <p>
              Crop behaviour follows the Strategy pattern. A strategy is a declarative rule set
              plus level guidance and a version number. The API registry looks up the strategy
              for the crop type and falls back to a generic “other crop” strategy when none is
              registered. The scoring engine, persistence and web client do not change when a
              new crop is added.
            </p>

            {rules.loading && <p className="muted small">Loading rule-set versions…</p>}
            {rules.error && (
              <p className="muted small">
                Rule-set metadata is unavailable right now. The scoring engine still reports its
                version on each assessment.
              </p>
            )}
            {rules.data && (
              <div className="table-wrap rule-table">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th scope="col">Crop strategy</th>
                      <th scope="col">Rule set</th>
                      <th scope="col">Version</th>
                      <th scope="col">Rules</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rules.data.strategies.map((strategy) => (
                      <tr key={strategy.cropType}>
                        <td>
                          {isCropType(strategy.cropType)
                            ? `${cropDefinition(strategy.cropType).emoji} ${
                                cropDefinition(strategy.cropType).label
                              }`
                            : strategy.cropType}
                        </td>
                        <td>{strategy.ruleSetId}</td>
                        <td>{strategy.ruleSetVersion}</td>
                        <td>{strategy.ruleCount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section>
            <p className="eyebrow">Data and privacy</p>
            <h2>What is stored, and who can see it</h2>
            <ul className="check-list">
              <li>
                <CheckIcon size={16} />
                Accounts use salted scrypt password hashes and short-lived signed tokens. Every
                farm, crop, observation and image request is scoped to the signed-in owner.
              </li>
              <li>
                <CheckIcon size={16} />
                Photos are optional and stored privately. In local mode they live in a server
                data directory; in cloud mode they use private object storage and short-lived
                signed URLs.
              </li>
              <li>
                <CheckIcon size={16} />
                Observations keep the assessment snapshots taken at the time, including the rule
                set version. That makes old results reproducible even after rules change.
              </li>
              <li>
                <CheckIcon size={16} />
                The demo account runs against in-memory data. Restarting the API resets it, so do
                not treat the demo as durable storage.
              </li>
            </ul>
          </section>

          <section>
            <p className="eyebrow">Limitations</p>
            <h2>Known boundaries of this MVP</h2>
            <ul className="limit-list">
              <li>
                The rules are expert-authored heuristics. They have not been validated against
                yield outcomes or local diagnostic data, and should not be presented as a
                validated agronomic model.
              </li>
              <li>
                Scores depend on observation quality. Different people may rate severity
                differently; the app records the rating but does not correct for observer bias.
              </li>
              <li>
                There is no weather-station, sensor, laboratory or image-analysis integration.
                Photos are for human comparison only and are never interpreted by the system.
              </li>
              <li>
                The interface is English-only, and the crop catalog covers tomato, rice, maize
                and a generic fallback — not every crop or local variety.
              </li>
              <li>
                There is no offline mode or SMS channel yet. A stable connection is required to
                sync records.
              </li>
              <li>
                Thresholds and weights are policy choices, not biological constants. They should
                be reviewed with local extension expertise before any real-world deployment.
              </li>
            </ul>
          </section>
        </div>

        <aside className="about-aside">
          <div className="card card-pad about-principles">
            <span className="method-icon">
              <ShieldIcon size={21} />
            </span>
            <h2>Design principles</h2>
            <ul>
              <li>Show the reasoning, not just the result.</li>
              <li>Treat missing data as missing, never as normal.</li>
              <li>Prefer low-regret advice over confident instructions.</li>
              <li>Keep crop rules versioned and replaceable.</li>
              <li>Escalate to people when the pattern is strong.</li>
            </ul>
          </div>

          <div className="card card-pad about-side-note">
            <h2>When to seek help</h2>
            <p className="muted small">
              Contact a qualified extension officer or agriculture professional if symptoms are
              spreading quickly, young plants are dying, fruit is rotting, or you are considering
              a chemical treatment.
            </p>
            <p className="about-side-contact">
              <InfoIcon size={15} />
              Bring the observation date, affected area, recent weather and photos to that
              conversation. Your CropCare record gives you all of them in one place.
            </p>
          </div>

          <div className="card card-pad about-side-note">
            <h2>Start with a real record</h2>
            <p className="muted small">
              The most useful thing you can do is record two honest observations a few days
              apart. One score is a snapshot; two scores start a trend.
            </p>
            <Link to="/observations/new" className="btn btn-primary btn-block">
              <LeafIcon size={17} />
              Record an observation
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
