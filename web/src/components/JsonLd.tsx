/** Renders a JSON-LD <script> (structured data for search engines). Pass null to render nothing. */
export default function JsonLd({ data }: { data: object | null }) {
  if (!data) return null;
  // `<` is escaped so a value like "</script>" can't close the tag.
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />;
}
