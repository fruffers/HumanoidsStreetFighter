import { STAGES } from '../data/stages';
import { renderStageThumbnail } from '../render/stages/StageArt';

/** Dev-only: renders every stage as a large flat image (open with ?debug=stages). */
export async function mountStagePreview(root: HTMLElement): Promise<void> {
  root.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:8px;background:#222';
  for (const s of STAGES) {
    const img = document.createElement('img');
    img.src = renderStageThumbnail(s.id, 960, 540);
    img.style.width = '100%';
    img.title = s.name;
    root.appendChild(img);
  }
}
