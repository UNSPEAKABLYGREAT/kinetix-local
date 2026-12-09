interface ClipNativeBridgeApi {
  saveFileBase64?: (filename: string, mimeType: string, base64Data: string) => void;
  shareText?: (title: string, content: string) => void;
}

function getBridge(): ClipNativeBridgeApi | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as { ClipNativeBridge?: ClipNativeBridgeApi };
  return win.ClipNativeBridge ?? null;
}

export function isAndroidBridgeAvailable(): boolean {
  return Boolean(getBridge());
}

export async function downloadBlobSmart(
  blob: Blob,
  filename: string,
  mimeType: string
): Promise<void> {
  const bridge = getBridge();
  if (bridge?.saveFileBase64) {
    const buffer = await blob.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    const chunkSize = 0x8000;
    const parts: string[] = [];
    for (let i = 0; i < bytes.length; i += chunkSize) {
      parts.push(String.fromCharCode(...bytes.subarray(i, i + chunkSize)));
    }
    bridge.saveFileBase64(filename, mimeType, btoa(parts.join('')));
    return;
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function shareTextSmart(title: string, content: string): boolean {
  const bridge = getBridge();
  if (bridge?.shareText) {
    bridge.shareText(title, content);
    return true;
  }
  if (typeof navigator !== 'undefined' && navigator.share) {
    void navigator.share({ title, text: content }).catch(() => undefined);
    return true;
  }
  if (typeof navigator !== 'undefined' && navigator.clipboard) {
    void navigator.clipboard.writeText(content).catch(() => undefined);
    return true;
  }
  return false;
}
