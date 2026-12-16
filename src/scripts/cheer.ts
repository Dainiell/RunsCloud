/** A short burst of small squares when work is finished. It only plays after the learner did something. */
const calm = matchMedia('(prefers-reduced-motion: reduce)');
export const still = () => calm.matches;
export function cheer(from: Element): void {
  if (still()) return;
  const r = from.getBoundingClientRect();
  const x = Math.min(Math.max(r.left + r.width / 2, 40), innerWidth - 40);
  const y = Math.min(Math.max(r.top + r.height / 2, 80), innerHeight - 80);
  const box = document.createElement('div');
  box.className = 'cheer';
  box.setAttribute('aria-hidden', 'true');
  box.style.translate = `${x}px ${y}px`;
  for (let i = 0; i < 22; i++) {
    const bit = document.createElement('i');
    bit.dataset['n'] = String(i % 4);
    box.append(bit);
    const turn = (i / 22) * 2 * Math.PI;
    const far = 70 + (i % 5) * 22;
    const to = `${Math.cos(turn) * far}px, ${Math.sin(turn) * far - 30}px`;
    bit.animate(
      [{ transform: 'translate(0, 0) scale(0.4)', opacity: 1 }, { transform: `translate(${to}) rotate(${i * 40}deg) scale(1)`, opacity: 1, offset: 0.6 }, { transform: `translate(${to}) translateY(50px) rotate(${i * 70}deg) scale(0.8)`, opacity: 0 }],
      { duration: 900 + (i % 4) * 90, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'forwards' },
    );
  }
  document.body.append(box);
  setTimeout(() => box.remove(), 1300);
}
