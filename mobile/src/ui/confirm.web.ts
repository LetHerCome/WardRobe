import { C, F } from './theme';

type Question = { title: string; text: string; yes: string; no: string; danger?: boolean };

/** The browser's own dialog, which embedded pages may not open with `window.confirm`. */
export const confirm = ({ title, text, yes, no, danger }: Question) =>
  new Promise<boolean>((resolve) => {
    const dialog = document.createElement('dialog');
    dialog.style.cssText = `border:0;border-radius:28px;padding:24px;width:min(340px,calc(100vw - 48px));box-sizing:border-box;background:${C.paper};color:${C.ink};font:17px/24px ${F.regular}`;
    const line = (words: string, style: string) => {
      const p = dialog.appendChild(document.createElement('p'));
      p.textContent = words;
      p.style.cssText = style;
    };
    line(title, `margin:0 0 8px;font:28px/30px ${F.display}`);
    line(text, `margin:0 0 20px;color:${C.muted}`);
    const button = (words: string, value: boolean, bg: string, fg: string) => {
      const b = dialog.appendChild(document.createElement('button'));
      b.textContent = words;
      b.style.cssText = `display:block;width:100%;min-height:52px;margin-top:10px;border:0;border-radius:26px;background:${bg};color:${fg};font:17px ${F.bold};cursor:pointer`;
      b.onclick = () => dialog.close(value ? 'yes' : '');
    };
    button(yes, true, danger ? C.danger : C.ink, '#FFFFFF');
    button(no, false, C.chip, C.ink);
    dialog.onclose = () => {
      dialog.remove();
      resolve(dialog.returnValue === 'yes');
    };
    document.body.append(dialog);
    dialog.showModal();
  });
