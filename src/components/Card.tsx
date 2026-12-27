import type { HTMLAttributes } from 'react';

export type CardAccent = 'who' | 'doingWhat' | 'where' | 'forWhat';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  elevated?: boolean;
  accent?: CardAccent;
}

export function Card({ elevated = false, accent, className = '', children, ...rest }: CardProps) {
  const classes = [
    'ui-card',
    elevated ? 'ui-card--elevated' : '',
    accent ? `ui-card--accent-${accent}` : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={classes} {...rest}>
      {children}
    </div>
  );
}
