type JsonLdProps = {
  data: Record<string, unknown>;
};

/**
 * JSON-LD structured data component for SEO.
 * Injects <script type="application/ld+json"> with XSS protection
 * against </script> tag injection.
 */
export function JsonLd({ data }: JsonLdProps) {
  const json = JSON.stringify(data);
  // Escape </script> to prevent XSS via JSON-LD injection
  const safeJson = json.replace(/<\/script>/gi, String.raw`<\/script>`);

  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJson }} />;
}
