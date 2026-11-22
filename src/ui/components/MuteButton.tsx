import { useEffect } from 'react';
import { useMuted, useServices } from '../services';

/** Corner sound toggle (also on the M key). */
export function MuteButton() {
  const { audio } = useServices();
  const muted = useMuted();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyM') audio.engine.setMuted(!audio.engine.isMuted());
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [audio]);
  return (
    <button
      className="mute-button"
      title={muted ? 'Sound off (M)' : 'Sound on (M)'}
      onClick={() => {
        audio.unlock();
        audio.engine.setMuted(!muted);
      }}
    >
      {muted ? '🔇' : '🔊'}
    </button>
  );
}
