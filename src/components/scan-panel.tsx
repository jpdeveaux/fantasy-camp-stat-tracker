"use client";

import { useRef, useState } from "react";
import { Camera, Keyboard, ScanLine } from "lucide-react";
import { connectWithCode } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/field";

type BarcodeDetectorConstructor = new (options?: { formats?: string[] }) => {
  detect(source: CanvasImageSource): Promise<Array<{ rawValue: string }>>;
};

declare global {
  interface Window {
    BarcodeDetector?: BarcodeDetectorConstructor;
  }
}

export function ScanPanel() {
  const [status, setStatus] = useState("Camera scanner");
  const [scanning, setScanning] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  async function startScan() {
    if (!window.BarcodeDetector) {
      setStatus("Manual code required on this browser");
      return;
    }

    setScanning(true);
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
    const video = videoRef.current;
    if (!video) return;
    video.srcObject = stream;
    await video.play();

    const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
    const tick = async () => {
      if (!videoRef.current) return;
      const codes = await detector.detect(videoRef.current);
      const value = codes[0]?.rawValue;
      if (value) {
        stream.getTracks().forEach((track) => track.stop());
        window.location.href = value;
        return;
      }
      window.setTimeout(tick, 350);
    };

    tick();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <ScanLine size={18} aria-hidden /> Connect
        </CardTitle>
      </CardHeader>
      <CardContent className="stack">
        <Button type="button" onClick={startScan}>
          <Camera size={16} aria-hidden /> Scan QR
        </Button>
        <video ref={videoRef} className={scanning ? "scanner-video" : "hidden"} muted playsInline />
        <p className="muted">{status}</p>
        <form action={connectWithCode} className="inline-form">
          <Label htmlFor="code">
            <Keyboard size={14} aria-hidden /> Manual code
          </Label>
          <Input id="code" name="code" placeholder="Paste link or code" />
          <Button type="submit" variant="secondary">
            Connect
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
