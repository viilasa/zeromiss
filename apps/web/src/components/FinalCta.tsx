import { Link } from 'react-router';
export default function FinalCta() {
  return (
    <section aria-labelledby="cta-title" className="pb-20 sm:pb-28">
      <div className="container-x">
        <div className="relative overflow-hidden rounded-[2rem] bg-ink px-6 py-16 text-center text-light sm:px-12 sm:py-20">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 left-1/2 h-64 w-[36rem] -translate-x-1/2 rounded-full bg-accent/40 blur-3xl"
          />
          <h2 id="cta-title" className="section-title relative mx-auto max-w-2xl">
            Your next lead is messaging someone right now.
          </h2>
          <p className="relative mx-auto mt-4 max-w-xl text-lg text-light/75">
            Make sure it&apos;s you who answers. Set it up yourself in about 10 minutes. 14 days
            free.
          </p>
          <Link to="/signup" className="btn-amber relative mt-8 px-8 py-4 text-base">
            Start your free trial
          </Link>
        </div>
      </div>
    </section>
  );
}
