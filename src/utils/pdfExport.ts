import { jsPDF } from 'jspdf';
import 'svg2pdf.js';

export async function exportBerthMapToPdf(
  svgElement: SVGSVGElement,
  filename: string
): Promise<void> {
  // Clone SVG so we can reset zoom/pan and ensure full map export
  const cloned = svgElement.cloneNode(true) as SVGSVGElement;
  const viewBoxWidth = 1560;
  const viewBoxHeight = 1500;

  cloned.setAttribute('viewBox', `0 0 ${viewBoxWidth} ${viewBoxHeight}`);
  cloned.setAttribute('width', String(viewBoxWidth));
  cloned.setAttribute('height', String(viewBoxHeight));

  // Remove interactive selection rings or UI-only overlays marked with data-no-export="true"
  cloned.querySelectorAll('[data-no-export="true"]').forEach((el) => el.remove());

  // Reset viewport transform group if present
  const viewportGroup = cloned.querySelector('#map-viewport-group');
  if (viewportGroup) {
    viewportGroup.removeAttribute('transform');
  }

  // A3 Landscape: 420mm x 297mm
  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a3',
  });

  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const margin = 6;
  const availW = pageW - margin * 2;
  const availH = pageH - margin * 2;

  const scale = Math.min(availW / viewBoxWidth, availH / viewBoxHeight);
  const drawW = viewBoxWidth * scale;
  const drawH = viewBoxHeight * scale;
  const offsetX = (pageW - drawW) / 2;
  const offsetY = (pageH - drawH) / 2;

  await pdf.svg(cloned, {
    x: offsetX,
    y: offsetY,
    width: drawW,
    height: drawH,
  });

  pdf.save(filename);
}

