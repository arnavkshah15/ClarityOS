'use client';

/**
 * Shared post-round UI: re-check urge + optional rematch.
 */

export interface GameUrgeFooterProps {
  urgeAfter: number | null;
  onUrgeChange: (n: number) => void;
  onRematch: () => void;
  rematchLabel?: string;
}

export function GameUrgeFooter({
  urgeAfter,
  onUrgeChange,
  onRematch,
  rematchLabel = 'Play again',
}: GameUrgeFooterProps) {
  return (
    <div className="space-y-3 rounded-2xl border border-clarity-borderSoft bg-clarity-card p-4">
      <label htmlFor="urge-after-game" className="label-text">
        How strong is the urge now?{' '}
        <span className="text-clarity-primary">{urgeAfter ?? '—'}/10</span>
      </label>
      <input
        id="urge-after-game"
        type="range"
        min={1}
        max={10}
        value={urgeAfter ?? 5}
        onChange={(e) => onUrgeChange(Number(e.target.value))}
        className="w-full accent-clarity-primary"
        aria-label="Urge intensity after the game from 1 to 10"
      />
      <button type="button" className="btn-secondary !py-2 text-sm" onClick={onRematch}>
        {rematchLabel}
      </button>
      <p className="text-xs text-clarity-faint">
        Optional rematch is fine — if the game becomes the new habit, close it and
        return to Today.
      </p>
    </div>
  );
}

export default GameUrgeFooter;
