import { Link } from 'react-router';

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center bg-light px-6 text-center">
      <div>
        <p className="eyebrow">404</p>
        <h1 className="mt-3 text-4xl font-semibold">This page went cold.</h1>
        <p className="mt-3 text-muted">Unlike your leads, it won&apos;t be answered.</p>
        <Link to="/" className="btn-primary mt-8">
          Back to home
        </Link>
      </div>
    </main>
  );
}
