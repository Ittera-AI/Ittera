/** `[01] — The problem` style index label used at the start of every section. */
export default function SectionLabel({ index, children }: { index: string; children: React.ReactNode }) {
  return (
    <p className="t-xs flex items-center gap-3">
      <span className="t-accent">[{index}]</span>
      <span aria-hidden="true" className="inline-block h-px w-8 bg-current opacity-40" />
      <span>{children}</span>
    </p>
  );
}
