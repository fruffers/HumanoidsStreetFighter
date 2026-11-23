import { useEffect } from 'react';
import { useOutlines, useServices } from '../services';

/** Corner toggle for the player-coloured outlines around fighters (also on the O key). */
export function OutlineButton() {
  const { settings, audio } = useServices();
  const on = useOutlines();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyO') settings.setOutlines(!settings.outlines);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [settings]);
  return (
    <button
      className={`outline-button ${on ? 'on' : 'off'}`}
      title={on ? 'Coloured outlines on (O)' : 'Coloured outlines off (O)'}
      aria-pressed={on}
      onClick={(e) => {
        e.stopPropagation();
        settings.setOutlines(!on);
        audio.sfx.play('select');
      }}
    >
      <span className="outline-icon" aria-hidden />
    </button>
  );
}
