import { useId } from "react";

interface BrandLogoProps {
  className?: string;
}

export function BrandLogo({ className = "size-24" }: BrandLogoProps) {
  const nameArcId = useId();

  return (
    <svg
      viewBox="0 0 100 100"
      role="img"
      aria-label="Mộc Chi Thảo"
      className={`block shrink-0 ${className}`}
    >
      <defs>
        <path id={nameArcId} d="M 19,65 Q 50,94 81,65" />
      </defs>
      <image href="/images/moc-chi-thao-brand.png" x="12" y="1" width="76" height="76" />
      <text
        className="font-serif font-bold"
        fill="#f3d18a"
        stroke="#21170f"
        strokeWidth="0.9"
        paintOrder="stroke"
        fontSize="9"
        textAnchor="middle"
      >
        <textPath href={`#${nameArcId}`} startOffset="50%">
          MỘC CHI THẢO
        </textPath>
      </text>
    </svg>
  );
}
