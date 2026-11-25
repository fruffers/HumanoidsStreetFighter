import { useAmecaRoast, useServices } from '../services';

/**
 * Switches Ameca's Roast Mode on/off: she stands still and attacks with sarcastic
 * speech bubbles that roast her opponent. Shown wherever Ameca can be picked.
 */
export function RoastToggle({ hint = true }: { hint?: boolean }) {
  const { settings, audio } = useServices();
  const on = useAmecaRoast();
  return (
    <button
      className={`roast-toggle ${on ? 'on' : 'off'}`}
      aria-pressed={on}
      onClick={(e) => {
        e.stopPropagation();
        settings.setAmecaRoast(!on);
        audio.sfx.play('select');
      }}
    >
      <span>🎤 ROAST MODE: <b>{on ? 'ON' : 'OFF'}</b></span>
      {hint && <span className="roast-hint">{on ? 'Stands still · roasts for big damage' : 'Press Super or click to switch on'}</span>}
    </button>
  );
}
