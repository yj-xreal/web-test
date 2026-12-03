import styles from './index.module.scss';

type FeatureItem = {
  id: string;
  title: string;
  body: string;
};

export function TemplateHero({ title, subtitle, cta }: { title: string; subtitle: string; cta: string }) {
  return (
    <section className={styles.hero}>
      <div className="mx-auto flex w-full max-w-6xl flex-col items-center px-6 py-32 text-center">
        <h1 className="text-4xl leading-tight font-bold text-white md:text-6xl">{title}</h1>
        <p className="mt-6 max-w-2xl text-base text-white/70 md:text-lg">{subtitle}</p>
        <span className="mt-10 inline-flex rounded-full border border-white/20 px-8 py-3 text-sm text-white">{cta}</span>
      </div>
    </section>
  );
}

export function TemplateFeatureGrid({ title, items }: { title: string; items: ReadonlyArray<FeatureItem> }) {
  return (
    <section className="mx-auto w-full max-w-6xl px-6 pb-32">
      <h2 className="mb-12 text-center text-2xl font-medium text-white md:text-4xl">{title}</h2>
      <div className="grid gap-6 md:grid-cols-3">
        {items.map(item => (
          <article key={item.id} className="rounded-2xl border border-white/10 bg-white/3 p-6">
            <h3 className="text-lg font-medium text-white">{item.title}</h3>
            <p className="mt-3 text-sm leading-relaxed text-white/60">{item.body}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
