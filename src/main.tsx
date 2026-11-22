import '@fontsource/bangers/400.css';
import '@fontsource/fredoka/400.css';
import '@fontsource/fredoka/600.css';
import '@fontsource/fredoka/700.css';
import './styles/global.css';

async function boot() {
  await Promise.all([
    document.fonts.load('400 32px "Bangers"'),
    document.fonts.load('700 32px "Fredoka"'),
    document.fonts.load('600 32px "Fredoka"'),
  ]).catch(() => undefined);
  const root = document.getElementById('root')!;
  const params = new URLSearchParams(location.search);
  if (params.get('debug') === 'stages') {
    const { mountStagePreview } = await import('./debug/StagePreview');
    await mountStagePreview(root);
    return;
  }
  const [{ createRoot }, { App }] = await Promise.all([import('react-dom/client'), import('./ui/App')]);
  createRoot(root).render(<App />);
}

void boot();
