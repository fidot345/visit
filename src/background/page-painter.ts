/** Free space around an element in its picture, in CSS pixels: a focus ring and an underline need it. */
const margin = 9;

/** The same in pixels of the picture. Only whole ones: between them everything would be blurred. */
export const marginAt = (ratio: number) => Math.round(margin * ratio);

interface Underline {
  readonly offset: number;
  readonly thickness: number;
}

/** Words one by one in the places where the browser has put them, so the lines are the same. */
function paintText(
  context: CanvasRenderingContext2D,
  text: Text,
  style: CSSStyleDeclaration,
  underline: Underline | null,
): void {
  context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  context.fillStyle = style.color;
  // The browser puts a line of text on whole pixels too.
  const ratio = context.getTransform().a;
  const { fontBoundingBoxAscent } = context.measureText(text.data);
  const ascent = Math.round(fontBoundingBoxAscent * ratio) / ratio;
  const range = document.createRange();
  for (const { 0: word, index } of text.data.matchAll(/\S+/g)) {
    range.setStart(text, index);
    range.setEnd(text, index + word.length);
    const { left, top } = range.getBoundingClientRect();
    context.fillText(word, left, top + ascent);
  }
  if (!underline) return;
  range.selectNodeContents(text);
  for (const { left, top, width } of range.getClientRects()) {
    context.fillRect(left, top + ascent + underline.offset, width, underline.thickness);
  }
}

function paintDrawing(context: CanvasRenderingContext2D, drawing: SVGSVGElement): void {
  const { left, top, width } = drawing.getBoundingClientRect();
  const scale = width / drawing.viewBox.baseVal.width;
  context.translate(left, top);
  context.scale(scale, scale);
  context.fillStyle = getComputedStyle(drawing).color;
  for (const path of drawing.querySelectorAll('path')) {
    context.fill(new Path2D(path.getAttribute('d') ?? ''));
  }
}

/** Where a box is drawn: like in the browser, its edges are always on whole pixels. */
function snap(box: DOMRect, ratio: number): DOMRect {
  const [left = 0, top = 0, right = 0, bottom = 0] = [box.left, box.top, box.right, box.bottom].map(
    (edge) => Math.round(edge * ratio) / ratio,
  );
  return new DOMRect(left, top, right - left, bottom - top);
}

function paintElement(
  context: CanvasRenderingContext2D,
  element: Element,
  others: ReadonlySet<Element>,
  outerUnderline: Underline | null,
): void {
  const box = snap(element.getBoundingClientRect(), context.getTransform().a);
  if (box.width === 0) return;
  const style = getComputedStyle(element);
  const radius = parseFloat(style.borderTopLeftRadius);
  const outline = (distance: number) => {
    context.beginPath();
    context.roundRect(
      box.x - distance,
      box.y - distance,
      box.width + 2 * distance,
      box.height + 2 * distance,
      radius && radius + distance,
    );
  };

  context.save();
  outline(0);
  context.fillStyle = style.backgroundColor;
  context.fill();
  if (style.overflow !== 'visible') context.clip();
  // The sharp edges of the pixel font. Safari has no such filter here: its copy is a little softer.
  if (style.filter !== 'none') context.filter = style.filter;

  if (element instanceof HTMLImageElement) {
    // A photo has the shape of its place, so nothing of it is cut.
    if (element.naturalWidth > 0) context.drawImage(element, box.x, box.y, box.width, box.height);
  } else if (element instanceof SVGSVGElement) {
    paintDrawing(context, element);
  } else {
    const underline = style.textDecorationLine.includes('underline')
      ? {
          offset: parseFloat(style.textUnderlineOffset),
          thickness: parseFloat(style.textDecorationThickness),
        }
      : outerUnderline;
    for (const child of element.childNodes) {
      if (child instanceof Text) paintText(context, child, style, underline);
      else if (child instanceof Element && !others.has(child)) {
        paintElement(context, child, others, underline);
      }
    }
  }

  if (element.matches(':focus-visible')) {
    const width = parseFloat(style.outlineWidth);
    outline(parseFloat(style.outlineOffset) + width / 2);
    context.lineWidth = width;
    context.strokeStyle = style.outlineColor;
    context.stroke();
  }
  context.restore();
}

/**
 * Draws an element with a margin around it on a canvas that gets its size. It knows only what our
 * pages have: backgrounds with round corners, photos, texts, underlines, focus rings and the mark.
 * The elements from `others` have pictures of their own and are left out.
 */
export function paintPart(
  context: CanvasRenderingContext2D,
  element: HTMLElement,
  others: ReadonlySet<Element>,
  ratio: number,
): void {
  const { left, top, width, height } = element.getBoundingClientRect();
  const { canvas } = context;
  const around = marginAt(ratio);
  canvas.width = Math.ceil(width * ratio) + 2 * around;
  canvas.height = Math.ceil(height * ratio) + 2 * around;
  const x = around - Math.round(left * ratio);
  const y = around - Math.round(top * ratio);
  context.setTransform(ratio, 0, 0, ratio, x, y);
  // Large photos get small as smoothly as on the page.
  context.imageSmoothingQuality = 'medium';
  paintElement(context, element, others, null);
}
