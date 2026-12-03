// QR detector (qr.md §4). Loaded only when the scan screen opens: native BarcodeDetector when it reads QR,
// otherwise the zxing ponyfill with the wasm served from our own build (works offline).
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url';

export interface QrDetector { detect(src: CanvasImageSource): Promise<string[]> }

interface NativeDetector { detect(src: CanvasImageSource): Promise<{ rawValue: string }[]> }
interface NativeCtor { new (o: { formats: string[] }): NativeDetector; getSupportedFormats(): Promise<string[]> }

export async function createDetector(): Promise<QrDetector> {
  const Native = (globalThis as { BarcodeDetector?: NativeCtor }).BarcodeDetector;
  if (Native) {
    try {
      if ((await Native.getSupportedFormats()).includes('qr_code')) {
        const d = new Native({ formats: ['qr_code'] });
        return { detect: async (s) => (await d.detect(s)).map((r) => r.rawValue) };
      }
    } catch { /* fall through to the ponyfill */ }
  }
  const { BarcodeDetector, prepareZXingModule } = await import('barcode-detector/ponyfill');
  await prepareZXingModule({
    overrides: { locateFile: (p: string, prefix: string) => (p.endsWith('.wasm') ? wasmUrl : prefix + p) },
    fireImmediately: true,
  });
  const d = new BarcodeDetector({ formats: ['qr_code'] });
  return { detect: async (s) => (await d.detect(s as ImageBitmapSource)).map((r) => r.rawValue) };
}
