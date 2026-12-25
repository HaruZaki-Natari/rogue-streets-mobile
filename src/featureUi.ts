/** ผูกปุ่ม SNEAK (ล่างขวา) และแถบ BUILD (เปิดจากแอปมือถือ) */
import { GameEngine } from './game/engine';
import { BUILD_ITEMS } from './game/featureConfig';

export function initFeatureUi(engine: GameEngine) {
  const strip = document.createElement('div');
  strip.id = 'build-strip';
  strip.className = 'hidden';
  document.body.append(strip);

  const button = (parent: HTMLElement, text: string, onTap: () => void, cls = 'btn sm') => {
    const b = document.createElement('button');
    b.className = cls;
    b.textContent = text;
    b.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      onTap();
    });
    parent.appendChild(b);
    return b;
  };

  for (const it of BUILD_ITEMS) {
    const cost = [
      it.cash ? `$${it.cash}` : '',
      it.scrap ? `${it.scrap} scrap` : '',
      it.timber ? `${it.timber} log` : '',
    ]
      .filter(Boolean)
      .join(' ') || 'free';
    const b = button(strip, it.name, () => engine.features.place(it.id));
    const small = document.createElement('small');
    small.textContent = cost;
    b.appendChild(small);
  }
  button(strip, 'REMOVE', () => engine.features.remove(), 'btn sm');
  button(strip, 'DONE', () => { engine.features.buildOpen = false; }, 'btn sm primary');

  const sneakBtn = document.getElementById('tbtn-sneak');
  if (sneakBtn) {
    sneakBtn.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      engine.features.toggleSneak();
    });
  }

  window.addEventListener('keydown', (ev) => {
    if ((ev.target as HTMLElement)?.tagName === 'INPUT') return;
    if (ev.code === 'KeyC') engine.features.toggleSneak();
    if (ev.code === 'KeyV') engine.features.buildOpen = !engine.features.buildOpen;
  });

  return function sync() {
    const playing = engine.mode === 'playing';
    strip.classList.toggle('hidden', !playing || !engine.features.buildOpen);
    if (sneakBtn) {
      sneakBtn.classList.toggle('active', engine.features.sneaking);
    }
  };
}
