import * as pdfjsLib from 'pdfjs-dist';

// Disable worker to avoid fetch issues
// This runs PDF parsing in the main thread (slower but works)
pdfjsLib.GlobalWorkerOptions.disableWorker = true;

export async function pdfToImages(pdfBlob: Blob): Promise<string[]> {
  const arrayBuffer = await pdfBlob.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  
  const images: string[] = [];
  const scale = 1.5; // Adjust scale for quality
  
  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const viewport = page.getViewport({ scale });
    
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    
    if (!context) {
      throw new Error('Failed to get canvas context');
    }
    
    canvas.height = viewport.height;
    canvas.width = viewport.width;
    
    await page.render({
      canvasContext: context,
      viewport: viewport
    }).promise;
    
    const imageUrl = canvas.toDataURL('image/png');
    images.push(imageUrl);
    
    page.cleanup();
  }
  
  return images;
}
