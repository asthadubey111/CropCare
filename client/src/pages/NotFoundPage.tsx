import { Link } from 'react-router-dom';
import { LeafIcon } from '../components/ui/Icons';

export function NotFoundPage() {
  return (
    <div className="not-found">
      <span className="not-found-code" aria-hidden="true">404</span>
      <span className="not-found-mark">
        <LeafIcon size={28} />
      </span>
      <h1>This page has not been planted</h1>
      <p className="muted">
        The link may be old, or the farm, crop or observation may have been deleted.
      </p>
      <div className="btn-row">
        <Link to="/dashboard" className="btn btn-primary">
          Back to dashboard
        </Link>
        <Link to="/farms" className="btn btn-secondary">
          Go to farms
        </Link>
      </div>
    </div>
  );
}
