import Image from "next/image";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { absoluteUrl, qrDataUrl } from "@/lib/qr";

type QrCardProps = {
  title: string;
  path: string;
  code?: string;
};

export async function QrCard({ title, path, code }: QrCardProps) {
  const src = await qrDataUrl(path);
  const url = absoluteUrl(path);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{code ?? url}</CardDescription>
      </CardHeader>
      <CardContent>
        <Image className="qr-image" src={src} alt={`${title} QR code`} width={240} height={240} unoptimized />
        <p className="manual-code">{code ?? url}</p>
      </CardContent>
    </Card>
  );
}
