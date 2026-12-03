import React, { useCallback, useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import { Camera, ImagePlus, QrCode } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

interface QRScannerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDetected: (rawText: string) => void;
  title?: string;
  description?: string;
}

interface BarcodeDetectorLike {
  detect: (source: CanvasImageSource) => Promise<Array<{ rawValue?: string }>>;
}

export const QRScannerDialog: React.FC<QRScannerDialogProps> = ({
  open,
  onOpenChange,
  onDetected,
  title = "Scan Room QR Code",
  description = "Point your camera at the sender's QR code to connect & stream immediately.",
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const handledRef = useRef(false);

  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraReady(false);
  }, []);

  const handleSuccess = useCallback(
    (value: string) => {
      if (handledRef.current || !value.trim()) return;
      handledRef.current = true;
      stopCamera();
      onDetected(value.trim());
      onOpenChange(false);
    },
    [onDetected, onOpenChange, stopCamera],
  );

  const decodeCanvas = useCallback(async (canvas: HTMLCanvasElement): Promise<string | null> => {
    // 1. Try native BarcodeDetector first when supported
    const BD = (window as unknown as { BarcodeDetector?: new (opts: { formats: string[] }) => BarcodeDetectorLike })
      .BarcodeDetector;
    if (BD) {
      try {
        const detector = new BD({ formats: ["qr_code"] });
        const found = await detector.detect(canvas);
        if (found[0]?.rawValue) return found[0].rawValue;
      } catch {
        // Fallback cleanly to jsQR
      }
    }

    // 2. Universal jsQR frame decode
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const decoded = jsQR(img.data, img.width, img.height, { inversionAttempts: "attemptBoth" });
    return decoded?.data || null;
  }, []);

  const startCamera = useCallback(async () => {
    stopCamera();
    setCameraError(null);
    handledRef.current = false;

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Camera access is unavailable in this browser. Import a QR screenshot instead.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      const v = videoRef.current;
      if (v) {
        v.srcObject = stream;
        await v.play();
        setCameraReady(true);
      }
    } catch (err) {
      setCameraError(
        err instanceof Error && err.name === "NotAllowedError"
          ? "Camera permission denied. Allow camera access or import a QR screenshot."
          : "Could not open camera on this device. Import a QR screenshot below.",
      );
    }
  }, [stopCamera]);

  useEffect(() => {
    if (!open) {
      stopCamera();
      handledRef.current = false;
      return;
    }
    void startCamera();
    return () => stopCamera();
  }, [open, startCamera, stopCamera]);

  useEffect(() => {
    if (!open || !cameraReady) return;
    if (!canvasRef.current) canvasRef.current = document.createElement("canvas");
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;

    let cancelled = false;
    let timer = 0;

    const scanFrame = async () => {
      if (cancelled || handledRef.current) return;
      const v = videoRef.current;
      if (v && v.videoWidth > 0 && v.videoHeight > 0) {
        const w = Math.min(640, v.videoWidth);
        const h = Math.round((v.videoHeight / v.videoWidth) * w);
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        ctx.drawImage(v, 0, 0, w, h);
        const raw = await decodeCanvas(canvas);
        if (raw && !cancelled) {
          handleSuccess(raw);
          return;
        }
      }
      timer = window.setTimeout(() => void scanFrame(), 140);
    };

    timer = window.setTimeout(() => void scanFrame(), 160);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, cameraReady, decodeCanvas, handleSuccess]);

  const handleImportQrImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    try {
      const bitmap = await createImageBitmap(file);
      const canvas = document.createElement("canvas");
      const maxDim = 1024;
      const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const raw = await decodeCanvas(canvas);
      if (!raw) {
        toast.error("No QR code found inside that image.");
        return;
      }
      handleSuccess(raw);
    } catch {
      toast.error("Could not decode QR image.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[440px] rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-0 overflow-hidden shadow-2xl">
        <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-5 py-4 pr-14 flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#2563EB] text-white">
            <QrCode className="h-4 w-4" />
          </span>
          <DialogHeader className="text-left space-y-0.5">
            <DialogTitle className="text-sm font-bold text-foreground">{title}</DialogTitle>
            <DialogDescription className="text-[11px] text-muted-foreground">
              {description}
            </DialogDescription>
          </DialogHeader>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleImportQrImage}
        />

        <div className="p-4 space-y-3">
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-zinc-950 flex items-center justify-center">
            {cameraError ? (
              <div className="px-6 text-center space-y-3 text-white">
                <Camera className="h-8 w-8 text-[#2563EB] mx-auto" />
                <p className="text-xs text-white/85">{cameraError}</p>
                <Button type="button" size="sm" variant="secondary" onClick={() => void startCamera()}>
                  Retry Camera
                </Button>
              </div>
            ) : (
              <>
                <video ref={videoRef} playsInline muted className="h-full w-full object-cover" />
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="h-44 w-44 rounded-2xl border-2 border-[#10B981] shadow-[0_0_0_9999px_rgba(9,9,11,0.45)]" />
                </div>
              </>
            )}
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
            className="w-full h-10 rounded-lg text-xs font-semibold"
          >
            <ImagePlus className="h-4 w-4 mr-1.5" />
            Import QR Screenshot / Image
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
