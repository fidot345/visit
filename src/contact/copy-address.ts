import { copiedTime } from '../config/motion.ts';
import { contact } from '../data/copy.ts';

/**
 * Turns the address into a button that copies it. Without JavaScript it stays a text to select.
 * Pages without the address are left as they are.
 */
export function enableAddressCopy(): void {
  const address = document.querySelector('.contact__address');
  const status = document.querySelector('.contact__status');
  if (!address || !status) return;

  const email = address.textContent;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = address.className;
  button.ariaLabel = `${contact.copyLabel} ${email}`;
  button.append(...address.childNodes);
  address.replaceWith(button);

  let hiding = 0;
  const copy = async () => {
    window.clearTimeout(hiding);
    status.textContent = '';
    try {
      await navigator.clipboard.writeText(email);
    } catch {
      // The browser gives no access to the clipboard: the address is selected to copy by hand.
      window.getSelection()?.selectAllChildren(button);
      return;
    }
    status.textContent = contact.copied;
    hiding = window.setTimeout(() => {
      status.textContent = '';
    }, copiedTime * 1000);
  };
  button.addEventListener('click', () => {
    void copy();
  });
}
