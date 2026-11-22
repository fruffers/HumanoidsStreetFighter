import { useEffect, useState } from 'react';
import type { GameMode } from '../../core/types';
import { pick } from '../../core/math';
import { STAGES } from '../../data/stages';
import { renderStageThumbnail } from '../../render/stages/StageArt';
import { useMusic } from '../hooks';
import { useMenuNav, useServices } from '../services';

interface Props {
  mode: GameMode;
  initial: string;
  onBack: () => void;
  onDone: (stageId: string) => void;
}

const OPTIONS = [...STAGES.map((s) => s.id), 'random'];

/** Pick where the brawl happens. */
export function StageSelectScreen({ initial, onBack, onDone }: Props) {
  const { audio } = useServices();
  const [index, setIndex] = useState(Math.max(0, OPTIONS.indexOf(initial)));
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  useMusic('select');

  useEffect(() => {
    // Paint thumbnails one per frame so the screen appears instantly.
    let cancelled = false;
    let i = 0;
    const next = () => {
      if (cancelled || i >= STAGES.length) return;
      const s = STAGES[i++];
      const url = renderStageThumbnail(s.id, 480, 270);
      setThumbs((t) => ({ ...t, [s.id]: url }));
      requestAnimationFrame(next);
    };
    requestAnimationFrame(next);
    return () => {
      cancelled = true;
    };
  }, []);

  const choose = (i: number) => {
    audio.sfx.play('confirm');
    const id = OPTIONS[i] === 'random' ? pick(STAGES).id : OPTIONS[i];
    onDone(id);
  };

  useMenuNav(['any'], (a) => {
    if (a === 'left' || a === 'up') {
      setIndex((i) => (i + OPTIONS.length - 1) % OPTIONS.length);
      audio.sfx.play('select');
    } else if (a === 'right' || a === 'down') {
      setIndex((i) => (i + 1) % OPTIONS.length);
      audio.sfx.play('select');
    } else if (a === 'confirm' || a === 'start') choose(index);
    else if (a === 'back') {
      audio.sfx.play('back');
      onBack();
    }
  }, true);

  return (
    <div className="screen stage-screen">
      <div className="bg-grid" />
      <h1 className="screen-title">PICK A BATTLEGROUND!</h1>
      <div className="stage-cards">
        {OPTIONS.map((id, i) => {
          const s = STAGES.find((st) => st.id === id);
          return (
            <button key={id} className={`stage-card ${i === index ? 'active' : ''}`} onMouseEnter={() => setIndex(i)} onClick={() => choose(i)}>
              <div className="stage-thumb">
                {s ? (thumbs[id] ? <img src={thumbs[id]} alt={s.name} /> : <div className="thumb-loading">Painting…</div>) : <div className="thumb-random">?</div>}
                {s?.badge && <span className="stage-badge">{s.badge}</span>}
              </div>
              <div className="stage-name">{s?.name ?? 'Surprise Me!'}</div>
              <div className="stage-location">{s?.location ?? 'Any of the above'}</div>
              {i === index && <div className="stage-blurb">{s?.blurb ?? 'Let fate decide where the bolts will fly.'}</div>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
