/** Renders JSON-LD in the server HTML (works with JavaScript off). */
export default function JsonLd({ data }: { data: object }) {
  // Every "<" becomes the six characters <, which JSON reads back as "<" but the HTML parser
  // can't mistake for a closing </script> tag. (Written "\\u003c": a single backslash is "<".)
  const safe = JSON.stringify(data).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safe }} />;
}
