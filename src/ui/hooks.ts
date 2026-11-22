import { useEffect, useState } from 'react';
import { useServices } from './services';

export function useViewport(): { w: number; h: number } {
  const [size, setSize] = useState({ w: window.innerWidth, h: window.innerHeight });
  useEffect(() => {
    const onResize = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return size;
}

/** Plays a background song while the calling screen is mounted. */
export function useMusic(songId: string | null): void {
  const { audio } = useServices();
  useEffect(() => {
    if (songId) audio.music.play(songId);
    else audio.music.stop(0.3);
  }, [audio, songId]);
}
