import { Link } from "react-router-dom";

export function NotFoundPage() {
  return (
    <section className="card ymom-form-card ymom-form-card--narrow">
      <div className="card-header">
        <h1 className="h4 mb-0">Page not found</h1>
      </div>
      <div className="card-body">
        <p className="text-body-secondary">The page you are looking for does not exist or has moved.</p>
        <Link to="/" className="btn btn-primary">
          Go to the start page
        </Link>
      </div>
    </section>
  );
}
