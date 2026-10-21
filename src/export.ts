function download(blob: Blob, filename: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href));
}

export function exportSVG(svg: SVGSVGElement, filename: string) {
  const source = new XMLSerializer().serializeToString(svg);
  download(new Blob([source], { type: 'image/svg+xml' }), `${filename}.svg`);
}

export async function exportPNG(svg: SVGSVGElement, filename: string) {
  let { width, height } = svg.viewBox.baseVal;
  width *= 2;
  height *= 2;

  const source = new XMLSerializer().serializeToString(svg);
  const svgURL = URL.createObjectURL(new Blob([source], { type: 'image/svg+xml' }));

  const image = new Image();
  image.src = svgURL;
  await image.decode();
  URL.revokeObjectURL(svgURL);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d')!.drawImage(image, 0, 0, width, height);

  const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));

  if (png) {
    download(png, `${filename}.png`);
  }
}
