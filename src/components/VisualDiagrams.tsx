import { PdfSection } from '../types';

interface VisualDiagramProps {
  variant: NonNullable<PdfSection['visualVariant']>;
  caption?: string;
}

export function VisualDiagram({ variant, caption }: VisualDiagramProps) {
  return (
    <figure className="my-5 rounded-lg border border-[#E4E7EC] bg-[#F8F9FB] overflow-hidden">
      <div className="p-5 flex items-center justify-center">
        {variant === 'loss_curve' && (
          <svg viewBox="0 0 520 180" className="w-full max-w-[500px] h-auto" aria-label="Gradient descent convex loss curve">
            <line x1="48" y1="150" x2="490" y2="150" stroke="#D4D4D0" strokeWidth="1.2" />
            <line x1="48" y1="20" x2="48" y2="150" stroke="#D4D4D0" strokeWidth="1.2" />
            <path d="M 85 32 Q 260 228 450 32" fill="none" stroke="#14171A" strokeWidth="2.2" />
            <circle cx="115" cy="60" r="4.5" fill="#C93326" />
            <circle cx="160" cy="96" r="4.5" fill="#C93326" />
            <circle cx="212" cy="121" r="4.5" fill="#C93326" />
            <circle cx="264" cy="130" r="5.5" fill="#15803D" />
            <path d="M115 60 L160 96 L212 121 L264 130" fill="none" stroke="#C93326" strokeWidth="1.4" strokeDasharray="4 3" />
            <path d="M398 70 Q320 40 198 112" fill="none" stroke="#9A3412" strokeWidth="1.4" strokeDasharray="3 3" />
            <circle cx="398" cy="70" r="4" fill="#9A3412" />
            <text x="58" y="34" fontSize="11" fill="#555D66" fontFamily="JetBrains Mono, monospace">error</text>
            <text x="415" y="166" fontSize="11" fill="#555D66" fontFamily="JetBrains Mono, monospace">step</text>
            <text x="122" y="54" fontSize="10" fill="#C93326" fontFamily="Manrope, sans-serif">Balanced step</text>
            <text x="330" y="45" fontSize="10" fill="#9A3412" fontFamily="Manrope, sans-serif">Too big</text>
            <text x="234" y="144" fontSize="10" fill="#15803D" fontFamily="Manrope, sans-serif">Lowest point</text>
          </svg>
        )}

        {variant === 'formula_board' && (
          <svg viewBox="0 0 520 170" className="w-full max-w-[500px] h-auto" aria-label="Contour trajectory comparison">
            <ellipse cx="260" cy="86" rx="180" ry="62" fill="none" stroke="#D4D4D0" strokeWidth="1.2" />
            <ellipse cx="260" cy="86" rx="124" ry="42" fill="none" stroke="#D4D4D0" strokeWidth="1.2" />
            <ellipse cx="260" cy="86" rx="68" ry="23" fill="none" stroke="#D4D4D0" strokeWidth="1.2" />
            <circle cx="260" cy="86" r="4.5" fill="#15803D" />
            <path d="M98 62 L148 70 L196 77 L232 82 L260 86" fill="none" stroke="#C93326" strokeWidth="2" />
            <path d="M110 124 L138 106 L154 114 L182 95 L202 103 L228 84 L245 92 L260 86" fill="none" stroke="#B45309" strokeWidth="1.6" />
            <text x="86" y="48" fontSize="10.5" fill="#C93326" fontFamily="Manrope, sans-serif">Full batch (smooth path)</text>
            <text x="86" y="145" fontSize="10.5" fill="#B45309" fontFamily="Manrope, sans-serif">One-by-one (faster, zig-zag)</text>
          </svg>
        )}

        {variant === 'queue_diagram' && (
          <svg viewBox="0 0 540 165" className="w-full max-w-[520px] h-auto" aria-label="Parallel summary workflow">
            <rect x="14" y="60" width="102" height="44" rx="6" fill="#FFFFFF" stroke="#14171A" strokeWidth="1.4" />
            <text x="65" y="85" textAnchor="middle" fontSize="11" fontWeight="600" fill="#14171A" fontFamily="Manrope, sans-serif">Upload</text>

            <rect x="150" y="60" width="102" height="44" rx="6" fill="#FFFFFF" stroke="#D4D4D0" strokeWidth="1.4" />
            <text x="201" y="85" textAnchor="middle" fontSize="11" fontWeight="600" fill="#14171A" fontFamily="Manrope, sans-serif">Queue</text>

            <line x1="116" y1="82" x2="150" y2="82" stroke="#555D66" strokeWidth="1.3" />
            <line x1="252" y1="82" x2="294" y2="28" stroke="#555D66" strokeWidth="1.2" />
            <line x1="252" y1="82" x2="294" y2="64" stroke="#555D66" strokeWidth="1.2" />
            <line x1="252" y1="82" x2="294" y2="100" stroke="#555D66" strokeWidth="1.2" />
            <line x1="252" y1="82" x2="294" y2="136" stroke="#555D66" strokeWidth="1.2" />

            {[
              { y: 14, label: 'Video Recap', color: '#15803D' },
              { y: 50, label: 'PDF Guide', color: '#C93326' },
              { y: 86, label: 'Audio', color: '#15803D' },
              { y: 122, label: 'Q&A Search', color: '#15803D' },
            ].map((node) => (
              <g key={node.label}>
                <rect x="294" y={node.y} width="114" height="28" rx="5" fill="#FFFFFF" stroke="#D4D4D0" strokeWidth="1.2" />
                <text x="351" y={node.y + 18} textAnchor="middle" fontSize="10.5" fill={node.color} fontWeight="500" fontFamily="Manrope, sans-serif">{node.label}</text>
                <line x1="408" y1={node.y + 14} x2="438" y2="82" stroke="#98A2B3" strokeWidth="1.1" />
              </g>
            ))}

            <rect x="438" y="60" width="88" height="44" rx="6" fill="#FFF5F3" stroke="#C93326" strokeWidth="1.4" />
            <text x="482" y="85" textAnchor="middle" fontSize="11" fontWeight="600" fill="#C93326" fontFamily="Manrope, sans-serif">Ready</text>
          </svg>
        )}

        {variant === 'cohort_chart' && (
          <svg viewBox="0 0 520 170" className="w-full max-w-[500px] h-auto" aria-label="Q2 vs Q3 retention cohort chart">
            <line x1="56" y1="138" x2="480" y2="138" stroke="#D4D4D0" strokeWidth="1.2" />
            <line x1="56" y1="22" x2="56" y2="138" stroke="#D4D4D0" strokeWidth="1.2" />
            {[
              { label: 'M0', q2: 100, q3: 100, x: 95 },
              { label: 'M1', q2: 66, q3: 74, x: 195 },
              { label: 'M2', q2: 49, q3: 58, x: 295 },
              { label: 'M3', q2: 38, q3: 47, x: 395 },
            ].map((bar) => (
              <g key={bar.label}>
                <rect x={bar.x - 20} y={138 - bar.q2 * 1.05} width="20" height={bar.q2 * 1.05} rx="2" fill="#D4D4D0" />
                <rect x={bar.x + 4} y={138 - bar.q3 * 1.05} width="20" height={bar.q3 * 1.05} rx="2" fill="#C93326" />
                <text x={bar.x + 2} y="156" textAnchor="middle" fontSize="10.5" fill="#555D66" fontFamily="JetBrains Mono, monospace">{bar.label}</text>
                <text x={bar.x + 14} y={132 - bar.q3 * 1.05} textAnchor="middle" fontSize="9.5" fill="#C93326" fontFamily="JetBrains Mono, monospace">{bar.q3}%</text>
              </g>
            ))}
            <text x="360" y="34" fontSize="10.5" fill="#555D66" fontFamily="Manrope, sans-serif">Gray: Q2 · Red: Q3 (+9 pts)</text>
          </svg>
        )}

        {variant === 'architecture' && (
          <svg viewBox="0 0 520 140" className="w-full max-w-[500px] h-auto" aria-label="Simple video summary flow">
            {['Add Video', 'Listen', 'Key Points', 'Make Guide', 'Ready'].map((label, idx) => (
              <g key={label}>
                <rect x={20 + idx * 98} y="48" width="80" height="44" rx="6" fill={idx === 3 ? '#FFF5F3' : '#FFFFFF'} stroke={idx === 3 ? '#C93326' : '#D4D4D0'} strokeWidth="1.3" />
                <text x={60 + idx * 98} y="74" textAnchor="middle" fontSize="10.5" fontWeight="500" fill={idx === 3 ? '#C93326' : '#14171A'} fontFamily="Manrope, sans-serif">{label}</text>
                {idx < 4 && <line x1={100 + idx * 98} y1="70" x2={118 + idx * 98} y2="70" stroke="#98A2B3" strokeWidth="1.4" />}
              </g>
            ))}
          </svg>
        )}
      </div>
      {caption && (
        <figcaption className="px-4 py-2.5 border-t border-[#E4E7EC] bg-white text-xs text-[#667085] font-mono tabular-nums">
          {caption}
        </figcaption>
      )}
    </figure>
  );
}
