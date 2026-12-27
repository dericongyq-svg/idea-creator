import { Sparkles, Volume2, VolumeX, Zap } from 'lucide-react';
import { Button } from '../../components';
import type { AppPreferences, IdeaPack, WheelSlice } from '../../core';

export interface VibeMixerBarProps {
  packs: IdeaPack[];
  slices: WheelSlice[];
  preferences: AppPreferences;
  disabled?: boolean;
  onTogglePack: (packId: string) => void;
  onEnableAllPacks: () => void;
  onToggleQuickSpin: () => void;
  onToggleSound: () => void;
}

export function VibeMixerBar({
  packs,
  slices,
  preferences,
  disabled = false,
  onTogglePack,
  onEnableAllPacks,
  onToggleQuickSpin,
  onToggleSound,
}: VibeMixerBarProps) {
  const allEnabled = packs.length > 0 && packs.every((pack) => pack.enabled);

  return (
    <div className="vibe-mixer" role="toolbar" aria-label="Vibe mixer controls">
      <div className="vibe-mixer__packs">
        <Button
          variant={allEnabled ? 'primary' : 'secondary'}
          size="sm"
          onClick={onEnableAllPacks}
          disabled={disabled || allEnabled}
          className="vibe-mixer__chaos-btn"
        >
          <Sparkles size={14} aria-hidden="true" />
          <span>Pure Chaos (All)</span>
        </Button>

        <div className="vibe-mixer__pill-list">
          {packs.map((pack) => {
            const activeSliceCount = slices.filter(
              (slice) => slice.packId === pack.id && slice.enabled
            ).length;

            return (
              <button
                key={pack.id}
                type="button"
                className={`vibe-pill${pack.enabled ? ' vibe-pill--active' : ''}`}
                aria-pressed={pack.enabled}
                onClick={() => onTogglePack(pack.id)}
                disabled={disabled}
                title={pack.description}
              >
                <span
                  className="vibe-pill__dot"
                  style={{ backgroundColor: pack.enabled ? pack.color : 'var(--border-strong)' }}
                  aria-hidden="true"
                />
                <span className="vibe-pill__name">{pack.name}</span>
                <span className="vibe-pill__count">{activeSliceCount}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="vibe-mixer__toggles">
        <button
          type="button"
          className={`vibe-toggle${preferences.quickSpin ? ' vibe-toggle--active' : ''}`}
          aria-pressed={preferences.quickSpin}
          onClick={onToggleQuickSpin}
          title="Fast 200ms wheel spins"
        >
          <Zap size={14} aria-hidden="true" />
          <span>Quick Spin</span>
        </button>

        <button
          type="button"
          className={`vibe-toggle${preferences.soundEnabled ? ' vibe-toggle--active' : ''}`}
          aria-pressed={preferences.soundEnabled}
          onClick={onToggleSound}
          aria-label={preferences.soundEnabled ? 'Mute tick sound' : 'Enable tick sound'}
          title={preferences.soundEnabled ? 'Wheel tick sound on' : 'Wheel tick sound off'}
        >
          {preferences.soundEnabled ? (
            <Volume2 size={14} aria-hidden="true" />
          ) : (
            <VolumeX size={14} aria-hidden="true" />
          )}
          <span>Sound</span>
        </button>
      </div>
    </div>
  );
}
