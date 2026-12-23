/** Plain text written for the category, at the foot of the page. Paragraphs are separated by blank lines. */
export function CategorySeo({ title, text }: { title: string; text: string | null }) {
  if (!text) return null;
  return (
    <section aria-labelledby="about-category" className="grid max-w-3xl gap-4 border-t border-line pt-12">
      <h2 id="about-category" className="type-h3">
        {title}
      </h2>
      {text.split(/\n\s*\n/).map((paragraph) => (
        <p key={paragraph.slice(0, 40)} className="text-muted type-body">
          {paragraph}
        </p>
      ))}
    </section>
  );
}
