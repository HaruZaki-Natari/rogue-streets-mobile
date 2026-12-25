/** ปุ่ม SNEAK / BUILD และแถบเลือกของสร้าง */
import { GameEngine } from './game/engine';
import { BUILD_ITEMS } from './game/featureConfig';

export function initFeatureUi(engine: GameEngine) {
  const bar = document.createElement('div');
  bar.id = 'feature-bar';
  bar.className = 'hidden';
  const strip = document.createElement('div');
  strip.id = 'build-strip';
  strip.className = 'hidden';
  document.body.append(bar, strip);

  const button = (parent: HTMLElement, text: string, onTap: () => void) => {
    const b = document.createElement('button');
    b.className = 'btn sm';
    b.textContent = text;
    b.addEventListener('pointerdown', (ev) => { ev.preventDefault(); ev.stopPropagation(); onTap(); });
    parent.appendChild(b);
    return b;
  };
  const sneak = button(bar, 'SNEAK', () => engine.features.toggleSneak());
  const build = button(bar, 'BUILD', () => { engine.features.buildOpen = !engine.features.buildOpen; });
  for (const it of BUILD_ITEMS) {
    const cost = [it.cash ? `$${it.cash}` : '', it.scrap ? `${it.scrap} scrap` : '', it.timber ? `${it.timber} log` : ''].filter(Boolean).join(' ') || 'free';
    const b = button(strip, it.name, () => engine.features.place(it.id));
    const small = document.createElement('small');
    small.textContent = cost;
    b.appendChild(small);
  }
  button(strip, 'REMOVE', () => engine.features.remove());

  window.addEventListener('keydown', (ev) => {
    if ((ev.target as HTMLElement)?.tagName === 'INPUT') return;
    if (ev.code === 'KeyC') engine.features.toggleSneak();
    if (ev.code === 'KeyV') engine.features.buildOpen = !engine.features.buildOpen;
  });

  return function sync() {
    const playing = engine.mode === 'playing';
    bar.classList.toggle('hidden', !playing);
    strip.classList.toggle('hidden', !playing || !engine.features.buildOpen);
    sneak.classList.toggle('primary', engine.features.sneaking);
    build.classList.toggle('primary', engine.features.buildOpen);
  };
}
