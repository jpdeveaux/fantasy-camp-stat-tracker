import QRCode from "qrcode";

export function baseUrl() {
  return process.env.APP_BASE_URL ?? "http://localhost:3000";
}

export function absoluteUrl(path: string) {
  return new URL(path, baseUrl()).toString();
}

export async function qrDataUrl(path: string) {
  return QRCode.toDataURL(absoluteUrl(path), {
    errorCorrectionLevel: "M",
    margin: 1,
    width: 240,
  });
}
