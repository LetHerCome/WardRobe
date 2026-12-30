import { C, W } from './theme';

type Question = { title: string; text: string; yes: string; no: string; danger?: boolean };

const letters = (weight: keyof typeof W, size: string) => `${W[weight].fontWeight} ${size} ${W[weight].fontFamily}`;

/** The iPhone's own question, drawn by hand: embedded pages may not open `window.confirm`. */
export const confirm = ({ title, text, yes, no, danger }: Question) =>
  new Promise<boolean>((resolve) => {
    const dialog = document.createElement('dialog');
    dialog.style.cssText = `border:0;border-radius:34px;padding:22px 16px 16px;width:min(320px,calc(100vw - 48px));box-sizing:border-box;background:rgba(250,250,252,.88);backdrop-filter:blur(40px) saturate(180%);-webkit-backdrop-filter:blur(40px) saturate(180%);color:${C.ink};box-shadow:0 30px 80px rgba(0,0,0,.28)`;
    const line = (words: string, style: string) => {
      const p = dialog.appendChild(document.createElement('p'));
      p.textContent = words;
      p.style.cssText = `padding:0 8px;${style}`;
    };
    line(title, `margin:0 0 4px;font:${letters('semibold', '17px/22px')}`);
    line(text, `margin:0 0 20px;font:${letters('regular', '15px/20px')};color:${C.muted}`);
    const row = dialog.appendChild(document.createElement('div'));
    // Short answers sit side by side, long ones on top of each other.
    row.style.cssText = `display:flex;gap:8px;flex-direction:${Math.max(yes.length, no.length) > 13 ? 'column' : 'row-reverse'}`;
    const button = (words: string, value: boolean, bg: string, fg: string) => {
      const b = row.appendChild(document.createElement('button'));
      b.textContent = words;
      b.style.cssText = `flex:1;min-height:48px;border:0;border-radius:24px;background:${bg};color:${fg};font:${letters('semibold', '17px')};cursor:pointer`;
      b.onclick = () => dialog.close(value ? 'yes' : '');
    };
    button(yes, true, danger ? C.danger : C.ink, '#FFFFFF');
    button(no, false, 'rgba(118,118,128,0.16)', C.ink);
    dialog.onclose = () => {
      dialog.remove();
      resolve(dialog.returnValue === 'yes');
    };
    document.body.append(dialog);
    dialog.showModal();
    dialog.animate([{ opacity: 0, transform: 'scale(1.12)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(0.32,0.72,0,1)' });
  });
