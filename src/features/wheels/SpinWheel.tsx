import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Lock, RotateCw, Unlock } from 'lucide-react';
import { Badge, Button, Card } from '../../components';
import { DIMENSION_META, playTickSound } from '../../core';
import type { DimensionKey, WheelSlice } from '../../core';
import { computeTargetRotation, easeOutCubic, getPointerSliceIndex } from './physics';

interface SliceShade {
  fill: string;
  text: string;
}

const SLICE_PALETTES: Record<DimensionKey, readonly SliceShade[]> = {
  who: [
    { fill: '#4f46e5', text: '#ffffff' },
    { fill: '#e0e7ff', text: '#312e81' },
    { fill: '#6366f1', text: '#ffffff' },
    { fill: '#eef2ff', text: '#3730a3' },
  ],
  doingWhat: [
    { fill: '#c2410c', text: '#ffffff' },
    { fill: '#ffedd5', text: '#7c2d12' },
    { fill: '#ea580c', text: '#ffffff' },
    { fill: '#fff7ed', text: '#9a3412' },
  ],
  where: [
    { fill: '#0f766e', text: '#ffffff' },
    { fill: '#ccfbf1', text: '#134e4a' },
    { fill: '#0d9488', text: '#ffffff' },
    { fill: '#f0fdfa', text: '#115e59' },
  ],
  forWhat: [
    { fill: '#be123c', text: '#ffffff' },
    { fill: '#ffe4e6', text: '#881337' },
    { fill: '#e11d48', text: '#ffffff' },
    { fill: '#fff1f2', text: '#9f1239' },
  ],
};

const SVG_SIZE = 300;
const CENTER = SVG_SIZE / 2;
const WHEEL_RADIUS = 132;
const OUTER_RIM_RADIUS = 139;
const LABEL_RADIUS = 122;

function getSliceShade(dimension: DimensionKey, index: number, total: number): SliceShade {
  const palette = SLICE_PALETTES[dimension];
  // Prevent the final slice from matching slice 0 when total % palette.length === 1
  if (total > 1 && index === total - 1 && total % palette.length === 1) {
    return palette[2] ?? palette[1];
  }
  return palette[index % palette.length];
}

function polarToCartesian(cx: number, cy: number, radius: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

function buildWedgePath(cx: number, cy: number, radius: number, startAngle: number, endAngle: number): string {
  const start = polarToCartesian(cx, cy, radius, endAngle);
  const end = polarToCartesian(cx, cy, radius, startAngle);
  const largeArc = endAngle - startAngle > 180 ? 1 : 0;
  return [
    `M ${cx} ${cy}`,
    `L ${end.x.toFixed(2)} ${end.y.toFixed(2)}`,
    `A ${radius} ${radius} 0 ${largeArc} 1 ${start.x.toFixed(2)} ${start.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

function truncateLabel(text: string, maxChars: number): string {
  const trimmed = text.trim();
  if (trimmed.length <= maxChars) return trimmed;
  const slice = trimmed.slice(0, maxChars - 1);
  const lastSpace = slice.lastIndexOf(' ');
  const base = lastSpace >= Math.floor(maxChars * 0.55) ? slice.slice(0, lastSpace) : slice;
  return `${base.trimEnd()}…`;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export interface SpinWheelProps {
  dimension: DimensionKey;
  slices: WheelSlice[];
  activePoolCount: number;
  selectedText: string | null;
  locked: boolean;
  shortcutKey: string;
  spinToken: number;
  targetWinnerId: string | null;
  durationMs: number;
  extraTurns: number;
  quickSpin: boolean;
  soundEnabled: boolean;
  isBusy: boolean;
  onToggleLock: (dimension: DimensionKey) => void;
  onSpinOne: (dimension: DimensionKey) => void;
  onSpinComplete: (dimension: DimensionKey, token: number) => void;
}

export function SpinWheel({
  dimension,
  slices,
  activePoolCount,
  selectedText,
  locked,
  shortcutKey,
  spinToken,
  targetWinnerId,
  durationMs,
  extraTurns,
  quickSpin,
  soundEnabled,
  isBusy,
  onToggleLock,
  onSpinOne,
  onSpinComplete,
}: SpinWheelProps) {
  const meta = DIMENSION_META[dimension];
  const [isSpinning, setIsSpinning] = useState(false);

  const rotorRef = useRef<SVGGElement | null>(null);
  const pointerRef = useRef<HTMLDivElement | null>(null);
  const rotationRef = useRef(0);
  const rafIdRef = useRef<number | null>(null);
  const lastHandledTokenRef = useRef(0);
  const completedTokenRef = useRef(0);
  const lastSliceIdxRef = useRef(-1);

  const onSpinCompleteRef = useRef(onSpinComplete);
  const soundEnabledRef = useRef(soundEnabled);
  const slicesRef = useRef(slices);
  const targetWinnerIdRef = useRef(targetWinnerId);
  const durationMsRef = useRef(durationMs);
  const extraTurnsRef = useRef(extraTurns);
  const quickSpinRef = useRef(quickSpin);

  onSpinCompleteRef.current = onSpinComplete;
  soundEnabledRef.current = soundEnabled;
  slicesRef.current = slices;
  targetWinnerIdRef.current = targetWinnerId;
  durationMsRef.current = durationMs;
  extraTurnsRef.current = extraTurns;
  quickSpinRef.current = quickSpin;

  // Cancel any pending rAF on unmount
  useEffect(() => {
    return () => {
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (spinToken <= 0 || spinToken === lastHandledTokenRef.current) return;
    lastHandledTokenRef.current = spinToken;

    const currentSlices = slicesRef.current;
    const winnerId = targetWinnerIdRef.current;
    const finishOnce = () => {
      if (completedTokenRef.current === spinToken) return;
      completedTokenRef.current = spinToken;
      setIsSpinning(false);
      onSpinCompleteRef.current(dimension, spinToken);
    };

    if (currentSlices.length === 0 || !winnerId) {
      finishOnce();
      return;
    }

    const foundIdx = currentSlices.findIndex((slice) => slice.id === winnerId);
    const winnerIndex = foundIdx >= 0 ? foundIdx : 0;

    const turns = quickSpinRef.current ? 2 : extraTurnsRef.current;
    const totalDuration = prefersReducedMotion()
      ? 0
      : quickSpinRef.current
        ? 200
        : Math.max(200, durationMsRef.current);

    const startDeg = rotationRef.current;
    const targetDeg = computeTargetRotation(startDeg, winnerIndex, currentSlices.length, turns);

    if (rafIdRef.current !== null) {
      window.cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }

    const applyDeg = (deg: number) => {
      rotationRef.current = deg;
      if (rotorRef.current) {
        rotorRef.current.style.transform = `rotate(${deg.toFixed(3)}deg)`;
        rotorRef.current.setAttribute('data-rotation', deg.toFixed(2));
      }
    };

    if (totalDuration === 0) {
      applyDeg(targetDeg);
      finishOnce();
      return;
    }

    setIsSpinning(true);
    lastSliceIdxRef.current = getPointerSliceIndex(startDeg, currentSlices.length);
    let startTime: number | null = null;

    const step = (timestamp: number) => {
      if (startTime === null) {
        startTime = timestamp;
      }
      const elapsed = Math.max(0, timestamp - startTime);
      const progress = Math.min(elapsed / totalDuration, 1);
      const eased = easeOutCubic(progress);
      const current = startDeg + (targetDeg - startDeg) * eased;

      applyDeg(current);

      const sliceIdx = getPointerSliceIndex(current, currentSlices.length);
      if (sliceIdx !== lastSliceIdxRef.current) {
        lastSliceIdxRef.current = sliceIdx;
        playTickSound(soundEnabledRef.current);
        if (pointerRef.current) {
          pointerRef.current.classList.remove('spin-wheel__pointer--tick');
          void pointerRef.current.offsetWidth;
          pointerRef.current.classList.add('spin-wheel__pointer--tick');
        }
      }

      if (progress < 1) {
        rafIdRef.current = window.requestAnimationFrame(step);
      } else {
        rafIdRef.current = null;
        applyDeg(targetDeg);
        finishOnce();
      }
    };

    rafIdRef.current = window.requestAnimationFrame(step);
  }, [dimension, spinToken]);

  const sliceGeometry = useMemo(() => {
    const count = slices.length;
    if (count === 0) return [];
    const sliceAngle = 360 / count;
    const maxChars = count >= 10 ? 17 : count >= 7 ? 19 : 21;
    const fontSize = count >= 10 ? 8.8 : count >= 7 ? 9.4 : 10.2;

    return slices.map((slice, index) => {
      const startAngle = index * sliceAngle;
      const endAngle = (index + 1) * sliceAngle;
      const midAngle = startAngle + sliceAngle / 2;
      const shade = getSliceShade(dimension, index, count);
      const pegPos = polarToCartesian(CENTER, CENTER, WHEEL_RADIUS - 3, startAngle);
      return {
        id: slice.id,
        label: truncateLabel(slice.text, maxChars),
        fullText: slice.text,
        path: count === 1 ? null : buildWedgePath(CENTER, CENTER, WHEEL_RADIUS, startAngle, endAngle),
        midAngle,
        fontSize,
        fill: shade.fill,
        textColor: shade.text,
        pegX: pegPos.x,
        pegY: pegPos.y,
      };
    });
  }, [dimension, slices]);

  const hasSlices = slices.length > 0 && activePoolCount > 0;

  // Keep live rotor transform driven imperatively so unrelated re-renders never reset it mid-spin
  useLayoutEffect(() => {
    if (!rotorRef.current) return;
    const deg = rotationRef.current;
    rotorRef.current.style.transform = `rotate(${deg.toFixed(3)}deg)`;
    rotorRef.current.setAttribute('data-rotation', deg.toFixed(2));
  }, [hasSlices]);
  const displayResult = selectedText && selectedText.trim().length > 0
    ? selectedText
    : hasSlices
      ? 'Ready to spin'
      : 'No active slices';

  const cardClassName = [
    'spin-wheel-card',
    `spin-wheel-card--${dimension}`,
    locked ? 'spin-wheel-card--locked' : '',
    isSpinning ? 'spin-wheel-card--spinning' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <Card
      elevated
      accent={dimension}
      className={cardClassName}
      role="region"
      aria-label={`${meta.label} wheel`}
    >
      <div className="spin-wheel-card__header">
        <div className="spin-wheel-card__title-group">
          <Badge tone={dimension}>{meta.label}</Badge>
          <kbd className="spin-kbd spin-kbd--sm" title={`Shortcut key ${shortcutKey}`}>
            {shortcutKey}
          </kbd>
          <span className="spin-wheel-card__count">
            {activePoolCount === 0
              ? '0 active'
              : slices.length < activePoolCount
                ? `${slices.length}/${activePoolCount}`
                : `${activePoolCount} active`}
          </span>
        </div>

        <button
          type="button"
          className={`spin-lock-btn${locked ? ' spin-lock-btn--locked' : ''}`}
          aria-pressed={locked}
          aria-label={locked ? `Unlock ${meta.label}` : `Lock ${meta.label}`}
          onClick={() => onToggleLock(dimension)}
          disabled={isSpinning}
        >
          {locked ? <Lock size={14} aria-hidden="true" /> : <Unlock size={14} aria-hidden="true" />}
          <span>{locked ? 'Locked' : 'Lock'}</span>
        </button>
      </div>

      <div className="spin-wheel__stage">
        <div
          ref={pointerRef}
          className="spin-wheel__pointer"
          aria-hidden="true"
        >
          <svg width="28" height="32" viewBox="0 0 28 32">
            <path
              d="M14 30 L3 7 C2 4.8 3.6 2 6 2 L22 2 C24.4 2 26 4.8 25 7 Z"
              fill="#1f1d1a"
              stroke="#ffffff"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <circle cx="14" cy="11" r="3.8" fill={meta.accentColor} />
          </svg>
        </div>

        <div className="spin-wheel__dial">
          <svg
            className="spin-wheel__svg"
            viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
            aria-hidden="true"
          >
            {/* Outer studio bezel */}
            <circle
              cx={CENTER}
              cy={CENTER}
              r={OUTER_RIM_RADIUS + 4}
              fill="var(--surface-muted)"
              stroke="var(--border-strong)"
              strokeWidth="2"
            />
            <circle
              cx={CENTER}
              cy={CENTER}
              r={OUTER_RIM_RADIUS}
              fill="#ffffff"
              stroke="var(--border)"
              strokeWidth="1.5"
            />

            {hasSlices ? (
              <g
                ref={rotorRef}
                className="spin-wheel__rotor"
                style={{
                  transformOrigin: `${CENTER}px ${CENTER}px`,
                }}
              >
                {slices.length === 1 ? (
                  <>
                    <circle
                      cx={CENTER}
                      cy={CENTER}
                      r={WHEEL_RADIUS}
                      fill={sliceGeometry[0].fill}
                      stroke="#ffffff"
                      strokeWidth="2"
                    />
                    <text
                      x={CENTER}
                      y={CENTER + 62}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill={sliceGeometry[0].textColor}
                      fontSize="11"
                      fontWeight="700"
                      transform={`rotate(180 ${CENTER} ${CENTER + 62})`}
                    >
                      {sliceGeometry[0].label}
                    </text>
                    <circle
                      cx={CENTER}
                      cy={CENTER + WHEEL_RADIUS - 6}
                      r="3"
                      fill="#ffffff"
                      opacity="0.85"
                    />
                  </>
                ) : (
                  <>
                    {sliceGeometry.map((wedge) => (
                      <g key={wedge.id}>
                        <path
                          d={wedge.path ?? ''}
                          fill={wedge.fill}
                          stroke="#ffffff"
                          strokeWidth="1.5"
                          strokeLinejoin="round"
                        />
                        <g transform={`rotate(${wedge.midAngle - 90} ${CENTER} ${CENTER})`}>
                          <text
                            x={CENTER + LABEL_RADIUS}
                            y={CENTER}
                            textAnchor="end"
                            dominantBaseline="central"
                            fill={wedge.textColor}
                            fontSize={wedge.fontSize}
                            fontWeight="700"
                            letterSpacing="-0.01em"
                          >
                            {wedge.label}
                          </text>
                        </g>
                      </g>
                    ))}
                    {sliceGeometry.map((wedge) => (
                      <circle
                        key={`peg-${wedge.id}`}
                        cx={wedge.pegX}
                        cy={wedge.pegY}
                        r="2.4"
                        fill="#ffffff"
                        stroke="rgba(31, 29, 26, 0.25)"
                        strokeWidth="0.75"
                      />
                    ))}
                  </>
                )}
              </g>
            ) : (
              <g>
                <circle
                  cx={CENTER}
                  cy={CENTER}
                  r={WHEEL_RADIUS - 4}
                  fill="var(--bg)"
                  stroke="var(--border-strong)"
                  strokeWidth="2"
                  strokeDasharray="6 6"
                />
                <text
                  x={CENTER}
                  y={CENTER + 58}
                  textAnchor="middle"
                  fill="var(--text-subtle)"
                  fontSize="12"
                  fontWeight="600"
                >
                  Enable slices in Pools
                </text>
              </g>
            )}

            {/* Inner crisp bezel ring */}
            <circle
              cx={CENTER}
              cy={CENTER}
              r={WHEEL_RADIUS + 1.5}
              fill="none"
              stroke="rgba(31, 29, 26, 0.08)"
              strokeWidth="2"
            />
          </svg>

          <button
            type="button"
            className="spin-wheel__hub"
            style={{
              backgroundColor: locked ? '#1f1d1a' : hasSlices ? meta.accentColor : 'var(--border-strong)',
            }}
            onClick={() => onSpinOne(dimension)}
            disabled={locked || isBusy || !hasSlices}
            aria-label={locked ? `${meta.label} is locked` : `Spin ${meta.label} hub`}
            title={locked ? 'Locked — press lock button to release' : `Spin ${meta.label}`}
          >
            {locked ? (
              <Lock size={16} aria-hidden="true" />
            ) : (
              <RotateCw size={16} className={isSpinning ? 'spin-icon-spinning' : ''} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      <div
        className={`spin-wheel-card__footer spin-wheel-card__footer--${dimension}${
          !selectedText ? ' spin-wheel-card__footer--empty' : ''
        }`}
      >
        <p className="spin-wheel-card__result" title={displayResult}>
          {displayResult}
        </p>
        <Button
          variant="ghost"
          size="sm"
          className="spin-wheel-card__spin-btn"
          onClick={() => onSpinOne(dimension)}
          disabled={locked || isBusy || !hasSlices}
          aria-label={`Spin ${meta.label}`}
        >
          <RotateCw size={13} aria-hidden="true" />
          <span>Spin</span>
        </Button>
      </div>
    </Card>
  );
}
