import { useId } from "react";

/**
 * Circular text badge. Decorative: the same words are on the page as text.
 * Rotation is driven by the parent scene through `data-stamp-ring`.
 */
export default function Stamp({ text, className = "" }: { text: string; className?: string }) {
  const pathId = `stamp-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <div aria-hidden="true" className={`l-stamp ${className}`}>
      <svg data-stamp-ring viewBox="0 0 120 120">
        <defs>
          <path id={pathId} d="M60,60 m-47,0 a47,47 0 1,1 94,0 a47,47 0 1,1 -94,0" />
        </defs>
        <text className="l-stamp__text">
          <textPath href={`#${pathId}`} textLength="292" lengthAdjust="spacing">
            {text}
          </textPath>
        </text>
      </svg>
      <span className="l-stamp__core" />
    </div>
  );
}
