import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Crop,
  FileText,
  FlipHorizontal2,
  ImagePlus,
  Loader2,
  Plus,
  RotateCw,
  ScanLine,
  Send,
  Sparkles,
  Trash2,
  Wand2,
  Zap,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { useDeviceIdentity } from "@/context/DeviceContext";
import { useSenderPeer } from "@/hooks/useSenderPeer";
import { saveToUserSpace } from "@/lib/userSpace";
import {
  DEFAULT_GUIDE_QUAD,
  detectDocumentQuad,
  quadShiftDistance,
  smoothQuad,
  warpDocumentFromCanvas,
  type Point,
  type Quad,
  type ScanFilter,
} from "@/lib/documentScanner";
import { prepareScannedDocuments, type ScanOutputFormat } from "@/lib/documentPackager";
import { cn } from "@/lib/utils";

interface CapturedSlide {
  id: string;
  sourceDataUrl: string;
  sourceWidth: number;
  sourceHeight: number;
  quad: Quad;
  filter: ScanFilter;
  rotation: number;
  warpedDataUrl: string;
  warpedWidth: number;
  warpedHeight: number;
}

type ScannerStage = "camera" | "crop" | "deck";

interface DocumentScannerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Optional callback to attach prepared file(s) to the sender queue instead of sending right away */
  onAttachFiles?: (files: File[]) => void;
}

const FILTER_LABELS: Array<{ id: ScanFilter; label: string }> = [
  { id: "original", label: "Original" },
  { id: "magic", label: "Magic Color" },
  { id: "crisp", label: "Document" },
  { id: "bw", label: "B&W Ink" },
];

const FORMAT_OPTIONS: Array<{ id: ScanOutputFormat; label: string; desc: string }> = [
  { id: "pdf", label: "PDF", desc: "Multi-page document" },
  { id: "docx", label: "DOCX", desc: "Word document" },
  { id: "jpg", label: "JPG", desc: "Photo per slide" },
  { id: "png", label: "PNG", desc: "Lossless image" },
];

function canvasFromDataUrl(dataUrl: string): Promise<HTMLCanvasElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = img.naturalWidth || img.width;
      c.height = img.naturalHeight || img.height;
      c.getContext("2d")!.drawImage(img, 0, 0);
      resolve(c);
    };
    img.onerror = () => reject(new Error("Could not load captured frame"));
    img.src = dataUrl;
  });
}

export const DocumentScannerDialog: React.FC<DocumentScannerDialogProps> = ({
  open,
  onOpenChange,
  onAttachFiles,
}) => {
  const { deviceId, identity, checkUsername, saveDeviceUsername } = useDeviceIdentity();
  const { sendFiles, transferProgress } = useSenderPeer();

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const analysisCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cropStageRef = useRef<HTMLDivElement>(null);

  const [stage, setStage] = useState<ScannerStage>("camera");
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);

  // Live detection state
  const [liveQuad, setLiveQuad] = useState<Quad>(DEFAULT_GUIDE_QUAD);
  const [edgeDetected, setEdgeDetected] = useState(false);
  const [stableFrames, setStableFrames] = useState(0);
  const prevQuadRef = useRef<Quad | null>(null);

  // Active slide being edited/cropped
  const [draftFrame, setDraftFrame] = useState<{
    dataUrl: string;
    width: number;
    height: number;
  } | null>(null);
  const [draftQuad, setDraftQuad] = useState<Quad>(DEFAULT_GUIDE_QUAD);
  const [draftFilter, setDraftFilter] = useState<ScanFilter>("magic");
  const [draftRotation, setDraftRotation] = useState(0);
  const [editingSlideId, setEditingSlideId] = useState<string | null>(null);
  const [draggingCorner, setDraggingCorner] = useState<number | null>(null);
  const [warping, setWarping] = useState(false);

  // Multi-slide deck + submission
  const [slides, setSlides] = useState<CapturedSlide[]>([]);
  const [outputFormat, setOutputFormat] = useState<ScanOutputFormat>("pdf");
  const [docTitle, setDocTitle] = useState(() => `Scan_${new Date().toISOString().slice(0, 10)}`);
  const [senderName, setSenderName] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setSenderName(identity?.username || localStorage.getItem("sender_name") || "");
      setDocTitle(`Scan_${new Date().toISOString().slice(0, 10)}`);
    } else {
      stopCamera();
      setSlides([]);
      setDraftFrame(null);
      setEditingSlideId(null);
      setStage("camera");
      setCameraError(null);
    }
  }, [open, identity?.username]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraReady(false);
    setTorchOn(false);
    setTorchSupported(false);
  }, []);

  const startCamera = useCallback(async () => {
    stopCamera();
    setCameraError(null);

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Camera access is unavailable in this browser. You can still import any photo or card image below.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      });

      streamRef.current = stream;
      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        await video.play();
        setCameraReady(true);
      }

      const track = stream.getVideoTracks()[0];
      const caps = track?.getCapabilities?.() as MediaTrackCapabilities & { torch?: boolean };
      if (caps && "torch" in caps && caps.torch) {
        setTorchSupported(true);
      }
    } catch (err) {
      const msg =
        err instanceof Error && err.name === "NotAllowedError"
          ? "Camera permission was denied. Allow camera access or import an image directly."
          : "Could not open camera on this device. Use Import Photo below to scan and crop any image.";
      setCameraError(msg);
    }
  }, [facingMode, stopCamera]);

  useEffect(() => {
    if (!open || stage !== "camera") {
      stopCamera();
      return;
    }
    void startCamera();
    return () => stopCamera();
  }, [open, stage, startCamera, stopCamera]);

  // Real-time document/card edge detection loop (~10 fps)
  useEffect(() => {
    if (!open || stage !== "camera" || !cameraReady) return;

    if (!analysisCanvasRef.current) {
      analysisCanvasRef.current = document.createElement("canvas");
    }
    const canvas = analysisCanvasRef.current;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;

    let stopped = false;
    let timer = 0;

    const tick = () => {
      if (stopped) return;
      const video = videoRef.current;
      if (video && video.videoWidth > 0 && video.videoHeight > 0) {
        const aw = 224;
        const ah = Math.max(120, Math.round((video.videoHeight / video.videoWidth) * aw));
        if (canvas.width !== aw || canvas.height !== ah) {
          canvas.width = aw;
          canvas.height = ah;
        }
        ctx.drawImage(video, 0, 0, aw, ah);
        const img = ctx.getImageData(0, 0, aw, ah);
        const result = detectDocumentQuad(img);

        if (result.detected) {
          const smoothed = smoothQuad(prevQuadRef.current, result.quad, 0.36);
          const shift = quadShiftDistance(prevQuadRef.current, smoothed);
          prevQuadRef.current = smoothed;
          setLiveQuad(smoothed);
          setEdgeDetected(true);
          setStableFrames((prev) => (shift < 0.025 ? Math.min(12, prev + 1) : 1));
        } else {
          prevQuadRef.current = smoothQuad(prevQuadRef.current, DEFAULT_GUIDE_QUAD, 0.18);
          setLiveQuad(prevQuadRef.current);
          setEdgeDetected(false);
          setStableFrames(0);
        }
      }
      timer = window.setTimeout(tick, 100);
    };

    timer = window.setTimeout(tick, 140);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [open, stage, cameraReady]);

  const toggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    try {
      const next = !torchOn;
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet & { torch: boolean }],
      });
      setTorchOn(next);
    } catch {
      toast.error("Flashlight is not controllable on this camera");
    }
  };

  const enterCropStage = useCallback(
    async (
      sourceCanvas: HTMLCanvasElement,
      initialQuad?: Quad,
      existingSlide?: CapturedSlide,
    ) => {
      // Run detection on downsampled copy if no initial quad was passed
      let detectedQuad = initialQuad;
      if (!detectedQuad) {
        const aw = 240;
        const ah = Math.max(120, Math.round((sourceCanvas.height / sourceCanvas.width) * aw));
        const probe = document.createElement("canvas");
        probe.width = aw;
        probe.height = ah;
        probe.getContext("2d")!.drawImage(sourceCanvas, 0, 0, aw, ah);
        const res = detectDocumentQuad(probe.getContext("2d")!.getImageData(0, 0, aw, ah));
        detectedQuad = res.quad;
      }

      setDraftFrame({
        dataUrl: sourceCanvas.toDataURL("image/jpeg", 0.94),
        width: sourceCanvas.width,
        height: sourceCanvas.height,
      });
      setDraftQuad(detectedQuad);
      setDraftFilter(existingSlide?.filter || "magic");
      setDraftRotation(existingSlide?.rotation || 0);
      setEditingSlideId(existingSlide?.id || null);
      setStage("crop");
    },
    [],
  );

  const handleCapturePhoto = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) {
      toast.error("Camera is still warming up");
      return;
    }
    const full = document.createElement("canvas");
    full.width = video.videoWidth;
    full.height = video.videoHeight;
    full.getContext("2d")!.drawImage(video, 0, 0, full.width, full.height);

    // Re-run edge detection right on captured still for crisp alignment
    const aw = 260;
    const ah = Math.max(120, Math.round((full.height / full.width) * aw));
    const probe = document.createElement("canvas");
    probe.width = aw;
    probe.height = ah;
    probe.getContext("2d")!.drawImage(full, 0, 0, aw, ah);
    const det = detectDocumentQuad(probe.getContext("2d")!.getImageData(0, 0, aw, ah));
    const bestQuad = det.detected ? det.quad : edgeDetected ? liveQuad : DEFAULT_GUIDE_QUAD;

    await enterCropStage(full, bestQuad);
  };

  const handleImportImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!files.length) return;

    const first = files[0];
    const url = URL.createObjectURL(first);
    try {
      const img = new Image();
      img.src = url;
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("Unsupported image"));
      });
      const maxDim = 1800;
      const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement("canvas");
      c.width = Math.round(img.naturalWidth * scale);
      c.height = Math.round(img.naturalHeight * scale);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      await enterCropStage(c);
    } catch {
      toast.error("Could not load that image");
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  // Drag corner handles in Crop Stage
  const updateCornerFromPointer = useCallback(
    (clientX: number, clientY: number, cornerIdx: number) => {
      const box = cropStageRef.current?.getBoundingClientRect();
      if (!box || box.width <= 0 || box.height <= 0) return;
      const nx = Math.max(0.01, Math.min(0.99, (clientX - box.left) / box.width));
      const ny = Math.max(0.01, Math.min(0.99, (clientY - box.top) / box.height));
      setDraftQuad((prev) => {
        const next: Quad = [{ ...prev[0] }, { ...prev[1] }, { ...prev[2] }, { ...prev[3] }];
        next[cornerIdx] = { x: nx, y: ny };
        return next;
      });
    },
    [],
  );

  useEffect(() => {
    if (draggingCorner === null) return;
    const onMove = (ev: PointerEvent) => updateCornerFromPointer(ev.clientX, ev.clientY, draggingCorner);
    const onUp = () => setDraggingCorner(null);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [draggingCorner, updateCornerFromPointer]);

  const commitCroppedSlide = async (goToCameraNext: boolean) => {
    if (!draftFrame) return;
    setWarping(true);
    try {
      const srcCanvas = await canvasFromDataUrl(draftFrame.dataUrl);
      const warped = warpDocumentFromCanvas(srcCanvas, draftQuad, draftFilter, draftRotation);
      const warpedDataUrl = warped.toDataURL("image/jpeg", 0.92);

      const newSlide: CapturedSlide = {
        id: editingSlideId || crypto.randomUUID(),
        sourceDataUrl: draftFrame.dataUrl,
        sourceWidth: draftFrame.width,
        sourceHeight: draftFrame.height,
        quad: draftQuad,
        filter: draftFilter,
        rotation: draftRotation,
        warpedDataUrl,
        warpedWidth: warped.width,
        warpedHeight: warped.height,
      };

      setSlides((prev) =>
        editingSlideId
          ? prev.map((s) => (s.id === editingSlideId ? newSlide : s))
          : [...prev, newSlide],
      );
      setEditingSlideId(null);
      setDraftFrame(null);
      toast.success(editingSlideId ? "Slide updated" : "Slide cropped & aligned");
      setStage(goToCameraNext ? "camera" : "deck");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not crop document");
    } finally {
      setWarping(false);
    }
  };

  const reEditSlide = async (slide: CapturedSlide) => {
    const c = await canvasFromDataUrl(slide.sourceDataUrl);
    await enterCropStage(c, slide.quad, slide);
  };

  const moveSlide = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= slides.length) return;
    setSlides((prev) => {
      const copy = [...prev];
      [copy[index], copy[target]] = [copy[target], copy[index]];
      return copy;
    });
  };

  const removeSlide = (id: string) => {
    setSlides((prev) => prev.filter((s) => s.id !== id));
  };

  const handleSubmit = async (mode: "send" | "attach") => {
    if (slides.length === 0) {
      toast.error("Capture at least one slide first");
      return;
    }

    const cleanSender = senderName.trim();
    if (mode === "send" && !cleanSender) {
      toast.error("Enter your sender username before sending");
      return;
    }

    setSubmitting(true);
    try {
      const preparedFiles = await prepareScannedDocuments(
        slides.map((s) => ({
          id: s.id,
          dataUrl: s.warpedDataUrl,
          width: s.warpedWidth,
          height: s.warpedHeight,
        })),
        outputFormat,
        docTitle,
      );

      if (mode === "attach" && onAttachFiles) {
        let savedLocalCount = 0;
        for (const preparedFile of preparedFiles) {
          try {
            await saveToUserSpace(deviceId || cleanSender || "local-device", preparedFile);
            savedLocalCount++;
          } catch {
            // Quota full or IndexedDB unavailable — still allow attaching to send box
          }
        }
        onAttachFiles(preparedFiles);
        toast.success(
          savedLocalCount > 0
            ? `Saved ${preparedFiles.map((f) => f.name).join(", ")} to My Space (Local) & added to Send box`
            : `Prepared ${preparedFiles.map((f) => f.name).join(", ")} and added to Send box`,
        );
        onOpenChange(false);
        return;
      }

      // Verify / save sender device username if not yet registered under that name
      if (!identity || identity.username.toLowerCase() !== cleanSender.toLowerCase()) {
        const avail = await checkUsername(cleanSender);
        if (!avail.available) {
          toast.error(avail.reason, {
            description: avail.suggestions.length
              ? `Try: ${avail.suggestions.map((s) => `@${s}`).join(", ")}`
              : undefined,
          });
          setSubmitting(false);
          return;
        }
        await saveDeviceUsername({ username: cleanSender });
      }

      const ok = await sendFiles(preparedFiles, cleanSender);
      if (ok) {
        toast.success(`Sent ${preparedFiles[0].name} to SRGEC as @${cleanSender}`);
        onOpenChange(false);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not prepare scanned document");
    } finally {
      setSubmitting(false);
    }
  };

  const quadPointsString = (q: Quad) =>
    q.map((p) => `${(p.x * 100).toFixed(2)},${(p.y * 100).toFixed(2)}`).join(" ");

  const maskHolePath = (q: Quad) =>
    `M0,0 H100 V100 H0 Z M${(q[0].x * 100).toFixed(2)},${(q[0].y * 100).toFixed(2)} ` +
    `L${(q[3].x * 100).toFixed(2)},${(q[3].y * 100).toFixed(2)} ` +
    `L${(q[2].x * 100).toFixed(2)},${(q[2].y * 100).toFixed(2)} ` +
    `L${(q[1].x * 100).toFixed(2)},${(q[1].y * 100).toFixed(2)} Z`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl p-0 overflow-hidden rounded-[28px] border-border/60 bg-card shadow-2xl max-h-[94svh] flex flex-col">
        {/* Top bar (pr-14 reserves space for single DialogContent close button) */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 pr-14 border-b border-border/60 bg-card/95 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2563EB] text-white">
              <ScanLine className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <DialogTitle className="text-base font-bold text-foreground">
                Scan to Document
              </DialogTitle>
              <p className="text-[11px] text-muted-foreground truncate">
                {stage === "camera"
                  ? "Smart edge outlining · Point at any document, card, or photo"
                  : stage === "crop"
                    ? "Drag corners for pixel-perfect perspective alignment"
                    : `${slides.length} slide${slides.length === 1 ? "" : "s"} ready · Choose PDF, DOCX, JPG, or PNG`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {slides.length > 0 && stage !== "deck" && (
              <Button
                size="sm"
                onClick={() => setStage("deck")}
                className="rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs h-9 px-3.5"
              >
                Submit ({slides.length})
              </Button>
            )}
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleImportImage}
        />

        {/* Body */}
        <div className="flex-1 overflow-y-auto min-h-0 bg-slate-950/95 text-white">
          <AnimatePresence mode="wait">
            {stage === "camera" && (
              <motion.div
                key="camera-stage"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex flex-col h-full"
              >
                <div className="relative flex-1 min-h-[340px] sm:min-h-[430px] bg-black flex items-center justify-center overflow-hidden">
                  {cameraError ? (
                    <div className="max-w-sm px-6 py-10 text-center space-y-4">
                      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-white/10 text-blue-400">
                        <Camera className="h-8 w-8" />
                      </div>
                      <p className="text-sm text-white/90 font-medium">{cameraError}</p>
                      <div className="flex flex-wrap justify-center gap-2">
                        <Button
                          onClick={() => void startCamera()}
                          variant="secondary"
                          className="rounded-full"
                        >
                          Retry Camera
                        </Button>
                        <Button
                          onClick={() => fileInputRef.current?.click()}
                          className="rounded-full bg-gradient-to-r from-blue-600 to-fuchsia-600 text-white"
                        >
                          <ImagePlus className="h-4 w-4 mr-1.5" />
                          Import Photo / Card
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <video
                        ref={videoRef}
                        playsInline
                        muted
                        className="h-full w-full object-cover max-h-[58vh]"
                      />

                      {/* Smart edge overlay SVG */}
                      {cameraReady && (
                        <svg
                          viewBox="0 0 100 100"
                          preserveAspectRatio="none"
                          className="pointer-events-none absolute inset-0 h-full w-full"
                        >
                          <path
                            d={maskHolePath(liveQuad)}
                            fill={edgeDetected ? "rgba(8, 12, 26, 0.42)" : "rgba(8, 12, 26, 0.25)"}
                            fillRule="evenodd"
                          />
                          <polygon
                            points={quadPointsString(liveQuad)}
                            fill={edgeDetected ? "rgba(56, 189, 248, 0.12)" : "transparent"}
                            stroke={
                              stableFrames >= 4
                                ? "#34D399"
                                : edgeDetected
                                  ? "#38BDF8"
                                  : "rgba(255,255,255,0.45)"
                            }
                            strokeWidth="0.75"
                            strokeDasharray={edgeDetected ? undefined : "2 1.5"}
                            strokeLinejoin="round"
                          />
                          {liveQuad.map((pt: Point, idx: number) => (
                            <circle
                              key={idx}
                              cx={pt.x * 100}
                              cy={pt.y * 100}
                              r={edgeDetected ? "1.35" : "0.9"}
                              fill={stableFrames >= 4 ? "#34D399" : edgeDetected ? "#38BDF8" : "#ffffff"}
                              stroke="#0f172a"
                              strokeWidth="0.35"
                            />
                          ))}
                        </svg>
                      )}

                      {/* Status Pill */}
                      <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2">
                        <div
                          className={cn(
                            "flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold backdrop-blur-md shadow-lg border",
                            stableFrames >= 4
                              ? "bg-emerald-500/85 border-emerald-300/40 text-white"
                              : edgeDetected
                                ? "bg-sky-500/80 border-sky-300/40 text-white"
                                : "bg-black/60 border-white/15 text-white/85",
                          )}
                        >
                          <span
                            className={cn(
                              "h-2 w-2 rounded-full",
                              stableFrames >= 4
                                ? "bg-white animate-ping"
                                : edgeDetected
                                  ? "bg-sky-200 animate-pulse"
                                  : "bg-white/60",
                            )}
                          />
                          {stableFrames >= 4
                            ? "Edges locked — Ready to capture"
                            : edgeDetected
                              ? "Smart edge outline active"
                              : "Waiting for document, card, or photo…"}
                        </div>
                      </div>
                    </>
                  )}
                </div>

                {/* Camera Controls Bar */}
                <div className="flex items-center justify-between gap-3 px-5 py-4 bg-slate-900 border-t border-white/10">
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => fileInputRef.current?.click()}
                      className="rounded-full text-white/85 hover:text-white hover:bg-white/10"
                    >
                      <ImagePlus className="h-4 w-4 mr-1.5" />
                      Import
                    </Button>
                    {torchSupported && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={toggleTorch}
                        className={cn(
                          "rounded-full hover:bg-white/10",
                          torchOn ? "text-amber-300" : "text-white/80",
                        )}
                        aria-label="Toggle flash"
                      >
                        <Zap className="h-4 w-4" />
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => setFacingMode((m) => (m === "environment" ? "user" : "environment"))}
                      className="rounded-full text-white/80 hover:text-white hover:bg-white/10"
                      aria-label="Flip camera"
                    >
                      <FlipHorizontal2 className="h-4 w-4" />
                    </Button>
                  </div>

                  <button
                    type="button"
                    onClick={handleCapturePhoto}
                    disabled={!cameraReady}
                    aria-label="Capture slide"
                    className="relative flex h-16 w-16 items-center justify-center rounded-full border-4 border-white/80 bg-white/15 p-1 transition-transform active:scale-95 disabled:opacity-40"
                  >
                    <span className="h-full w-full rounded-full bg-gradient-to-br from-blue-400 to-fuchsia-500 shadow-lg" />
                  </button>

                  <div className="flex items-center gap-2 min-w-[88px] justify-end">
                    {slides.length > 0 && (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => setStage("deck")}
                        className="rounded-full bg-white text-slate-900 hover:bg-white/90 font-semibold"
                      >
                        Done ({slides.length})
                      </Button>
                    )}
                  </div>
                </div>
              </motion.div>
            )}

            {stage === "crop" && draftFrame && (
              <motion.div
                key="crop-stage"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex flex-col p-4 sm:p-5 space-y-4 bg-slate-950"
              >
                <div className="flex items-center justify-between text-xs text-white/80">
                  <span className="flex items-center gap-1.5">
                    <Crop className="h-3.5 w-3.5 text-sky-400" />
                    Drag any corner dot to refine alignment
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setDraftRotation((r) => (r + 90) % 360)}
                      className="h-8 rounded-full text-white/85 hover:bg-white/10 text-xs"
                    >
                      <RotateCw className="h-3.5 w-3.5 mr-1" />
                      Rotate
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setDraftQuad(DEFAULT_GUIDE_QUAD)}
                      className="h-8 rounded-full text-white/85 hover:bg-white/10 text-xs"
                    >
                      Reset Box
                    </Button>
                  </div>
                </div>

                {/* Interactive Crop Canvas */}
                <div className="relative mx-auto max-w-full flex items-center justify-center">
                  <div
                    ref={cropStageRef}
                    className="relative inline-block touch-none select-none overflow-hidden rounded-2xl shadow-2xl"
                    style={{ maxHeight: "50vh" }}
                  >
                    <img
                      src={draftFrame.dataUrl}
                      alt="Captured frame for cropping"
                      className="block max-h-[50vh] w-auto object-contain select-none"
                      draggable={false}
                    />
                    <svg
                      viewBox="0 0 100 100"
                      preserveAspectRatio="none"
                      className="pointer-events-none absolute inset-0 h-full w-full"
                    >
                      <path
                        d={maskHolePath(draftQuad)}
                        fill="rgba(5, 8, 20, 0.56)"
                        fillRule="evenodd"
                      />
                      <polygon
                        points={quadPointsString(draftQuad)}
                        fill="rgba(56, 189, 248, 0.08)"
                        stroke="#38BDF8"
                        strokeWidth="0.7"
                      />
                    </svg>

                    {draftQuad.map((pt, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onPointerDown={(ev) => {
                          ev.preventDefault();
                          setDraggingCorner(idx);
                        }}
                        aria-label={`Corner handle ${idx + 1}`}
                        style={{
                          left: `${pt.x * 100}%`,
                          top: `${pt.y * 100}%`,
                        }}
                        className={cn(
                          "absolute -translate-x-1/2 -translate-y-1/2 h-7 w-7 rounded-full border-2 border-white bg-sky-500 shadow-lg flex items-center justify-center cursor-grab active:cursor-grabbing transition-transform",
                          draggingCorner === idx && "scale-125 bg-fuchsia-500",
                        )}
                      >
                        <span className="h-2 w-2 rounded-full bg-white" />
                      </button>
                    ))}
                  </div>
                </div>

                {/* Scan Enhancement Filter Chips */}
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Wand2 className="h-3.5 w-3.5 text-fuchsia-400 mr-1" />
                  {FILTER_LABELS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setDraftFilter(f.id)}
                      className={cn(
                        "rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all",
                        draftFilter === f.id
                          ? "bg-gradient-to-r from-blue-500 to-fuchsia-500 text-white shadow-md"
                          : "bg-white/10 text-white/75 hover:bg-white/20",
                      )}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                {/* Action Row */}
                <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-white/10">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      setDraftFrame(null);
                      setEditingSlideId(null);
                      setStage(slides.length > 0 ? "deck" : "camera");
                    }}
                    className="rounded-full text-white/80 hover:bg-white/10"
                  >
                    Retake
                  </Button>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={warping}
                      onClick={() => void commitCroppedSlide(true)}
                      className="rounded-full font-semibold"
                    >
                      {warping ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> : <Plus className="h-4 w-4 mr-1.5" />}
                      Save &amp; Next Slide
                    </Button>
                    <Button
                      type="button"
                      disabled={warping}
                      onClick={() => void commitCroppedSlide(false)}
                      className="rounded-full bg-gradient-to-r from-blue-600 to-fuchsia-600 text-white font-semibold"
                    >
                      {warping ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> : <Check className="h-4 w-4 mr-1.5" />}
                      {editingSlideId ? "Update & Review" : "Crop & Submit"}
                    </Button>
                  </div>
                </div>
              </motion.div>
            )}

            {stage === "deck" && (
              <motion.div
                key="deck-stage"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="p-5 sm:p-6 space-y-5 bg-card text-foreground"
              >
                {/* Captured Slides Grid */}
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-bold">
                      Aligned Slides ({slides.length})
                    </p>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => fileInputRef.current?.click()}
                        className="rounded-full h-8 text-xs"
                      >
                        <ImagePlus className="h-3.5 w-3.5 mr-1" />
                        Add Image
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => setStage("camera")}
                        className="rounded-full h-8 text-xs bg-blue-600 text-white hover:bg-blue-700"
                      >
                        <Camera className="h-3.5 w-3.5 mr-1" />
                        Click More Pictures
                      </Button>
                    </div>
                  </div>

                  {slides.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-border py-10 text-center text-sm text-muted-foreground">
                      No slides yet. Click &ldquo;Click More Pictures&rdquo; to scan documents or cards.
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-60 overflow-y-auto pr-1">
                      {slides.map((slide, idx) => (
                        <div
                          key={slide.id}
                          className="group relative rounded-2xl border border-border/80 bg-secondary/30 p-2 flex flex-col gap-2"
                        >
                          <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-white">
                            <img
                              src={slide.warpedDataUrl}
                              alt={`Scanned slide ${idx + 1}`}
                              className="h-full w-full object-contain"
                            />
                            <span className="absolute top-1.5 left-1.5 rounded-full bg-slate-900/80 px-2 py-0.5 text-[10px] font-bold text-white">
                              #{idx + 1}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-1">
                            <div className="flex items-center gap-0.5">
                              <button
                                type="button"
                                onClick={() => moveSlide(idx, -1)}
                                disabled={idx === 0}
                                className="rounded-lg p-1 text-muted-foreground hover:bg-secondary disabled:opacity-30"
                                title="Move earlier"
                              >
                                <ChevronLeft className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveSlide(idx, 1)}
                                disabled={idx === slides.length - 1}
                                className="rounded-lg p-1 text-muted-foreground hover:bg-secondary disabled:opacity-30"
                                title="Move later"
                              >
                                <ChevronRight className="h-3.5 w-3.5" />
                              </button>
                            </div>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => void reEditSlide(slide)}
                                className="rounded-lg px-2 py-1 text-[11px] font-medium text-blue-600 hover:bg-blue-500/10"
                              >
                                Re-crop
                              </button>
                              <button
                                type="button"
                                onClick={() => removeSlide(slide.id)}
                                className="rounded-lg p-1 text-destructive hover:bg-destructive/10"
                                title="Delete slide"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Output Format Selector */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Prepare Document As
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {FORMAT_OPTIONS.map((fmt) => {
                      const active = outputFormat === fmt.id;
                      return (
                        <button
                          key={fmt.id}
                          type="button"
                          onClick={() => setOutputFormat(fmt.id)}
                          className={cn(
                            "rounded-2xl border p-3 text-left transition-all",
                            active
                              ? "border-blue-500 bg-blue-500/10 shadow-sm ring-1 ring-blue-500/40"
                              : "border-border/70 bg-secondary/30 hover:bg-secondary/60",
                          )}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-bold">{fmt.label}</span>
                            <FileText className={cn("h-4 w-4", active ? "text-blue-600" : "text-muted-foreground")} />
                          </div>
                          <p className="mt-1 text-[10px] text-muted-foreground">{fmt.desc}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Document Title + Sender Username */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label htmlFor="scan-doc-title" className="text-xs font-semibold text-foreground">
                      Document Filename
                    </label>
                    <Input
                      id="scan-doc-title"
                      value={docTitle}
                      onChange={(e) => setDocTitle(e.target.value)}
                      placeholder="Assignment_Scan"
                      className="h-11 rounded-2xl"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="scan-sender-name" className="text-xs font-semibold text-foreground">
                      Sender Username
                    </label>
                    <Input
                      id="scan-sender-name"
                      value={senderName}
                      onChange={(e) => setSenderName(e.target.value)}
                      placeholder="Enter your unique username"
                      className="h-11 rounded-2xl"
                    />
                  </div>
                </div>

                {transferProgress.active && (
                  <div className="rounded-2xl border border-blue-500/30 bg-blue-500/5 p-3 space-y-2">
                    <div className="flex justify-between text-xs font-medium">
                      <span>Sending scanned document to SRGEC…</span>
                      <span className="text-blue-600 font-bold">{transferProgress.progress}%</span>
                    </div>
                    <Progress value={transferProgress.progress} className="h-2" />
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-border/60">
                  {onAttachFiles && (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={submitting || slides.length === 0}
                      onClick={() => void handleSubmit("attach")}
                      className="rounded-full h-11 px-5"
                    >
                      <Sparkles className="h-4 w-4 mr-1.5" />
                      Add to Send Box
                    </Button>
                  )}
                  <Button
                    type="button"
                    disabled={submitting || transferProgress.active || slides.length === 0}
                    onClick={() => void handleSubmit("send")}
                    className="rounded-lg h-10 px-5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin mr-2" />
                        Preparing &amp; Sending…
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4 mr-2" />
                        Submit &amp; Send {outputFormat.toUpperCase()} to SRGEC
                      </>
                    )}
                  </Button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </DialogContent>
    </Dialog>
  );
};
