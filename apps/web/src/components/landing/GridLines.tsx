/**
 * Fixed column hairlines behind the whole landing page. They are the one
 * structure every section shares, so content moves between sections without
 * any visible section edge.
 */
export default function GridLines() {
  return (
    <div aria-hidden="true" className="l-gridlines">
      <div className="l-shell l-gridlines__inner">
        {Array.from({ length: 7 }, (_, i) => (
          <span key={i} />
        ))}
      </div>
    </div>
  );
}
