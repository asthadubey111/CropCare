import { GUIDANCE_PRIORITY_META } from '@cropcare/shared';
import type { GuidanceItem, GuidancePriority } from '@cropcare/shared';

const PRIORITY_ORDER: GuidancePriority[] = ['now', 'soon', 'consult', 'monitor'];

interface GuidanceListProps {
  guidance: GuidanceItem[];
  limit?: number;
}

export function GuidanceList({ guidance, limit }: GuidanceListProps) {
  const visible = limit ? guidance.slice(0, limit) : guidance;

  if (visible.length === 0) {
    return <p className="muted">No specific guidance was generated for this observation.</p>;
  }

  const groups = PRIORITY_ORDER.map((priority) => ({
    priority,
    items: visible.filter((item) => item.priority === priority),
  })).filter((group) => group.items.length > 0);

  return (
    <div className="guidance-list">
      {groups.map((group) => (
        <div className="guidance-group" key={group.priority}>
          <h3 className={`guidance-heading priority-${group.priority}`}>
            {GUIDANCE_PRIORITY_META[group.priority].label}
          </h3>
          <ul>
            {group.items.map((item) => (
              <li key={item.id} className="guidance-item">
                <span className={`priority-bar priority-${item.priority}`} aria-hidden="true" />
                <span>{item.text}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
