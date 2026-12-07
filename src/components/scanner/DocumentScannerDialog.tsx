import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Crop,
  FileText,
  ImagePlus,
  Loader2,
  Plus,
  RefreshCw,
  RotateCw,
  ScanLine,
  Send,
  Sparkles,
  Trash2,
  Wand2,
  X,
  Zap,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useDeviceIdentity } from "@/context/DeviceContext";
import { useSenderPeer } from "@/hooks/useSenderPeer";
import {
  computeVisibleVideoCrop,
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
import { extractOcrFromDataUrl, type OcrLineBox } from "@/lib/ocrEngine";
import { createUuid, safeLocalGet } from "@/lib/safeRuntime";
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
  ocrText?: string;
  ocrLines?: OcrLineBox[];
  ocrStatus?: "pending" | "done" | "unavailable";
}

type ScannerStage = "camera" | "crop" | "deck";

interface DocumentScannerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAttachFiles?: (files: File[]) => void;
}

const FILTER_LABELS: Array<{ id: ScanFilter; label: string }> = [
  { id: "crisp", label: "OCR Crisp" },
  { id: "magic", label: "Magic Color" },
  { id: "bw", label: "B&W Scan" },
  { id: "original", label: "Original" },
];

const FORMAT_OPTIONS: Array<{ id: ScanOutputFormat; label: string; desc: string }> = [
  { id: "pdf", label: "PDF", desc: "Searchable OCR PDF" },
  { id: "docx", label: "DOCX", desc: "Image + OCR text" },
  { id: "jpg", label: "JPG", desc: "Photo per slide" },
  { id: "png", label: "PNG", desc: "Lossless image" },
];

const IDLE_VIEWPORT_GUIDE: Quad = [
  { x: 0.11, y: 0.2 },
  { x: 0.89, y: 0.2 },
  { x: 0.89, y: 0.73 },
  { x: 0.11, y: 0.73 },
];

const AUTO_CAPTURE_FRAMES = 14; // ~1.5s steady lock at ~100ms per tick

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
  const { identity, checkUsername, saveDeviceUsername } = useDeviceIdentity();
  const { sendFiles, transferProgress } = useSenderPeer();

  const viewfinderRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const analysisCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cropStageRef = useRef<HTMLDivElement>(null);
  const captureTriggeredRef = useRef(false);

  const [stage, setStage] = useState<ScannerStage>("camera");
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [autoEnhance, setAutoEnhance] = useState(true);

  // Live detection state
  const [liveQuad, setLiveQuad] = useState<Quad>(IDLE_VIEWPORT_GUIDE);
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
  const [draftFilter, setDraftFilter] = useState<ScanFilter>("crisp");
  const [draftRotation, setDraftRotation] = useState(0);
  const [editingSlideId, setEditingSlideId] = useState<string | null>(null);
  const [draggingCorner, setDraggingCorner] = useState<number | null>(null);
  const [warping, setWarping] = useState(false);

  // Multi-slide deck + OCR + submission
  const [slides, setSlides] = useState<CapturedSlide[]>([]);
  const [ocrExpanded, setOcrExpanded] = useState(false);
  const [outputFormat, setOutputFormat] = useState<ScanOutputFormat>("pdf");
  const [docTitle, setDocTitle] = useState(() => `Scan_${new Date().toISOString().slice(0, 10)}`);
  const [senderName, setSenderName] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraReady(false);
    setTorchOn(false);
    setTorchSupported(false);
  }, []);

  useEffect(() => {
    if (open) {
      setSenderName(identity?.username || safeLocalGet("sender_name") || "");
      setDocTitle(`Scan_${new Date().toISOString().slice(0, 10)}`);
      captureTriggeredRef.current = false;
    } else {
      stopCamera();
      setSlides([]);
      setDraftFrame(null);
      setEditingSlideId(null);
      setStage("camera");
      setCameraError(null);
      setOcrExpanded(false);
    }
  }, [open, identity?.username, stopCamera]);

  const startCamera = useCallback(async () => {
    stopCamera();
    setCameraError(null);
    captureTriggeredRef.current = false;
    setStableFrames(0);

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Camera access is unavailable in this browser. Import a photo or card below.");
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
          ? "Camera permission denied. Allow camera access or tap Import to scan a photo."
          : "Could not open camera on this device. Tap Import to scan and crop any image.";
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

  const toggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track || !torchSupported) {
      toast.info("Flashlight is unavailable on this camera");
      return;
    }
    try {
      const next = !torchOn;
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet & { torch: boolean }],
      });
      setTorchOn(next);
    } catch {
      toast.error("Unable to toggle flashlight on this device");
    }
  };

  const enterCropStage = useCallback(
    async (
      sourceCanvas: HTMLCanvasElement,
      initialQuad?: Quad,
      existingSlide?: CapturedSlide,
    ) => {
      let detectedQuad = initialQuad;
      if (!detectedQuad) {
        const aw = 280;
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
      setDraftFilter(existingSlide?.filter || (autoEnhance ? "crisp" : "original"));
      setDraftRotation(existingSlide?.rotation || 0);
      setEditingSlideId(existingSlide?.id || null);
      setStage("crop");
    },
    [autoEnhance],
  );

  const handleCapturePhoto = useCallback(async () => {
    const video = videoRef.current;
    const vf = viewfinderRef.current;
    if (!video || !video.videoWidth) {
      toast.error("Camera is still warming up");
      return;
    }
    if (captureTriggeredRef.current) return;
    captureTriggeredRef.current = true;

    const vw = video.videoWidth;
    const vh = video.videoHeight;
    const cw = vf?.clientWidth || vw;
    const ch = vf?.clientHeight || vh;
    const crop = computeVisibleVideoCrop(vw, vh, cw, ch);

    const full = document.createElement("canvas");
    full.width = Math.max(160, Math.round(crop.sw));
    full.height = Math.max(160, Math.round(crop.sh));
    full.getContext("2d")!.drawImage(
      video,
      crop.sx,
      crop.sy,
      crop.sw,
      crop.sh,
      0,
      0,
      full.width,
      full.height,
    );

    const aw = 288;
    const ah = Math.max(120, Math.round((full.height / full.width) * aw));
    const probe = document.createElement("canvas");
    probe.width = aw;
    probe.height = ah;
    probe.getContext("2d")!.drawImage(full, 0, 0, aw, ah);
    const det = detectDocumentQuad(probe.getContext("2d")!.getImageData(0, 0, aw, ah));
    const bestQuad = det.detected ? det.quad : edgeDetected ? liveQuad : DEFAULT_GUIDE_QUAD;

    await enterCropStage(full, bestQuad);
  }, [edgeDetected, enterCropStage, liveQuad]);

  // Real-time document/card edge detection loop aligned 1:1 with visible object-cover viewport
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
      const vf = viewfinderRef.current;
      if (video && video.videoWidth > 0 && video.videoHeight > 0) {
        const vw = video.videoWidth;
        const vh = video.videoHeight;
        const cw = vf?.clientWidth || vw;
        const ch = vf?.clientHeight || vh;
        const crop = computeVisibleVideoCrop(vw, vh, cw, ch);

        const aw = 272;
        const ah = Math.max(120, Math.round((crop.sh / Math.max(1, crop.sw)) * aw));
        if (canvas.width !== aw || canvas.height !== ah) {
          canvas.width = aw;
          canvas.height = ah;
        }
        ctx.drawImage(video, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, aw, ah);
        const img = ctx.getImageData(0, 0, aw, ah);
        const result = detectDocumentQuad(img);

        if (result.detected) {
          const smoothed = smoothQuad(prevQuadRef.current, result.quad, 0.38);
          const shift = quadShiftDistance(prevQuadRef.current, smoothed);
          prevQuadRef.current = smoothed;
          setLiveQuad(smoothed);
          setEdgeDetected(true);
          setStableFrames((prev) => (shift < 0.024 ? Math.min(AUTO_CAPTURE_FRAMES + 2, prev + 1) : 1));
        } else {
          prevQuadRef.current = smoothQuad(prevQuadRef.current, IDLE_VIEWPORT_GUIDE, 0.16);
          setLiveQuad(prevQuadRef.current);
          setEdgeDetected(false);
          setStableFrames(0);
        }
      }
      timer = window.setTimeout(tick, 100);
    };

    timer = window.setTimeout(tick, 120);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [open, stage, cameraReady]);

  // Auto-capture when device held steady over detected edges
  useEffect(() => {
    if (!open || stage !== "camera" || !cameraReady || !edgeDetected) return;
    if (stableFrames >= AUTO_CAPTURE_FRAMES && !captureTriggeredRef.current) {
      void handleCapturePhoto();
    }
  }, [open, stage, cameraReady, edgeDetected, stableFrames, handleCapturePhoto]);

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
      const maxDim = 2000;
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

  const runSlideOcrInBackground = useCallback(
    async (slideId: string, warpedDataUrl: string, warpedWidth: number, warpedHeight: number) => {
      try {
        const ocr = await extractOcrFromDataUrl(warpedDataUrl, warpedWidth, warpedHeight);
        setSlides((prev) =>
          prev.map((s) =>
            s.id === slideId
              ? {
                  ...s,
                  ocrText: ocr.text,
                  ocrLines: ocr.lines,
                  ocrStatus: "done",
                }
              : s,
          ),
        );
      } catch {
        setSlides((prev) =>
          prev.map((s) => (s.id === slideId ? { ...s, ocrStatus: "unavailable" } : s)),
        );
      }
    },
    [],
  );

  const commitCroppedSlide = async (goToCameraNext: boolean) => {
    if (!draftFrame) return;
    setWarping(true);
    try {
      const srcCanvas = await canvasFromDataUrl(draftFrame.dataUrl);
      const warped = warpDocumentFromCanvas(srcCanvas, draftQuad, draftFilter, draftRotation);
      const warpedDataUrl = warped.toDataURL("image/jpeg", 0.93);
      const slideId = editingSlideId || createUuid();

      const newSlide: CapturedSlide = {
        id: slideId,
        sourceDataUrl: draftFrame.dataUrl,
        sourceWidth: draftFrame.width,
        sourceHeight: draftFrame.height,
        quad: draftQuad,
        filter: draftFilter,
        rotation: draftRotation,
        warpedDataUrl,
        warpedWidth: warped.width,
        warpedHeight: warped.height,
        ocrStatus: "pending",
      };

      setSlides((prev) =>
        editingSlideId
          ? prev.map((s) => (s.id === editingSlideId ? newSlide : s))
          : [...prev, newSlide],
      );
      setEditingSlideId(null);
      setDraftFrame(null);
      toast.success(editingSlideId ? "Slide updated" : "Slide captured & aligned");
      setStage(goToCameraNext ? "camera" : "deck");

      void runSlideOcrInBackground(slideId, warpedDataUrl, warped.width, warped.height);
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

  const combinedOcrText = useMemo(
    () =>
      slides
        .map((s) => s.ocrText?.trim() || "")
        .filter(Boolean)
        .join("\n\n"),
    [slides],
  );

  const ocrPendingCount = useMemo(
    () => slides.filter((s) => s.ocrStatus === "pending").length,
    [slides],
  );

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
          ocrText: s.ocrText,
          ocrLines: s.ocrLines,
        })),
        outputFormat,
        docTitle,
      );

      if (mode === "attach" && onAttachFiles) {
        onAttachFiles(preparedFiles);
        toast.success(`Prepared ${preparedFiles.map((f) => f.name).join(", ")} and added to Send box`);
        onOpenChange(false);
        return;
      }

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

  const autoCapProgress = Math.min(1, stableFrames / AUTO_CAPTURE_FRAMES);
  const autoCapSecondsLeft = Math.max(1, Math.ceil(((AUTO_CAPTURE_FRAMES - stableFrames) * 100) / 1000));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        hideCloseButton
        className={cn(
          "p-0 overflow-hidden bg-slate-950 flex flex-col border-0 shadow-2xl",
          // Mobile: true full-screen edge-to-edge 100dvh; Desktop: clean centered modal
          "fixed inset-0 left-0 top-0 translate-x-0 translate-y-0 w-screen h-[100dvh] max-w-none max-h-[100dvh] rounded-none",
          "sm:inset-auto sm:left-[50%] sm:top-[50%] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:w-full sm:max-w-3xl sm:h-[min(860px,92vh)] sm:rounded-[28px] sm:border sm:border-white/15",
        )}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleImportImage}
        />

        <AnimatePresence mode="wait">
          {stage === "camera" && (
            <motion.div
              key="camera-stage"
              ref={viewfinderRef}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="relative flex-1 w-full h-full flex flex-col justify-between overflow-hidden bg-slate-950 select-none"
            >
              {/* Full-bleed Camera Preview */}
              {!cameraError && (
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="absolute inset-0 h-full w-full object-cover"
                />
              )}

              {/* Live Glowing Document Outline + Perfect Circular Corner Handles */}
              {cameraReady && !cameraError && (
                <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
                  <svg
                    viewBox="0 0 100 100"
                    preserveAspectRatio="none"
                    className="h-full w-full"
                  >
                    <defs>
                      <filter id="doc-edge-glow" x="-20%" y="-20%" width="140%" height="140%">
                        <feGaussianBlur stdDeviation="0.55" result="blur" />
                        <feMerge>
                          <feMergeNode in="blur" />
                          <feMergeNode in="SourceGraphic" />
                        </feMerge>
                      </filter>
                    </defs>
                    <path
                      d={maskHolePath(liveQuad)}
                      fill={edgeDetected ? "rgba(5, 10, 24, 0.42)" : "rgba(5, 10, 24, 0.26)"}
                      fillRule="evenodd"
                    />
                    <polygon
                      points={quadPointsString(liveQuad)}
                      fill={edgeDetected ? "rgba(96, 165, 250, 0.12)" : "transparent"}
                      stroke={edgeDetected ? "#93C5FD" : "rgba(255,255,255,0.5)"}
                      strokeWidth={edgeDetected ? 2.5 : 1.75}
                      vectorEffect="non-scaling-stroke"
                      strokeDasharray={edgeDetected ? undefined : "6 5"}
                      strokeLinejoin="round"
                      filter={edgeDetected ? "url(#doc-edge-glow)" : undefined}
                    />
                  </svg>
                  {liveQuad.map((pt: Point, idx: number) => (
                    <span
                      key={idx}
                      style={{ left: `${pt.x * 100}%`, top: `${pt.y * 100}%` }}
                      className={cn(
                        "absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white transition-all duration-100",
                        edgeDetected
                          ? "h-3.5 w-3.5 bg-[#60A5FA] shadow-[0_0_12px_rgba(96,165,250,0.95)]"
                          : "h-2.5 w-2.5 bg-white/90 shadow-sm",
                      )}
                    />
                  ))}
                </div>
              )}

              {/* Camera Error / Fallback Overlay */}
              {cameraError && (
                <div className="absolute inset-0 z-10 flex flex-col items-center justify-center p-6 text-center gap-4 bg-slate-950">
                  <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-[#2563EB]/20 border border-[#2563EB]/35 text-[#60A5FA]">
                    <Camera className="h-8 w-8" />
                  </div>
                  <div className="max-w-xs space-y-1.5">
                    <p className="text-sm font-bold text-white">Camera Ready Check</p>
                    <p className="text-xs text-white/75 leading-relaxed">{cameraError}</p>
                  </div>
                  <div className="flex flex-wrap justify-center gap-2.5">
                    <Button
                      onClick={() => void startCamera()}
                      variant="secondary"
                      className="rounded-full h-10 px-5"
                    >
                      Retry Camera
                    </Button>
                    <Button
                      onClick={() => fileInputRef.current?.click()}
                      className="rounded-full h-10 px-5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white"
                    >
                      <ImagePlus className="h-4 w-4 mr-1.5" />
                      Import Photo / Card
                    </Button>
                  </div>
                </div>
              )}

              {/* Top Frosted Header Bar + Status Chips */}
              <div className="relative z-20 px-3 sm:px-4 pt-[max(12px,env(safe-area-inset-top))] space-y-2.5">
                <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#0F172A]/78 backdrop-blur-xl border border-white/12 px-3.5 py-2.5 shadow-lg">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2563EB] text-white shadow-md">
                      <ScanLine className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <DialogTitle className="text-sm sm:text-base font-bold text-white leading-tight">
                        Document Scanner
                      </DialogTitle>
                      <p className="text-[11px] text-white/65 truncate">
                        AI-powered edge detection &amp; OCR
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {slides.length > 0 && (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => setStage("deck")}
                        className="rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs h-8 px-3 font-semibold"
                      >
                        Review ({slides.length})
                      </Button>
                    )}
                    <button
                      type="button"
                      onClick={() => onOpenChange(false)}
                      aria-label="Close scanner"
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
                    >
                      <X className="h-4.5 w-4.5" />
                    </button>
                  </div>
                </div>

                {/* Detection Status Pills Row (matches reference screenshot) */}
                {!cameraError && (
                  <div className="flex flex-wrap items-center justify-center gap-2 pointer-events-none">
                    <div
                      className={cn(
                        "inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[11.5px] font-semibold backdrop-blur-md border shadow-md transition-colors",
                        edgeDetected
                          ? "bg-[#064E3B]/75 border-[#10B981]/50 text-emerald-100"
                          : "bg-[#0F172A]/75 border-white/15 text-white/85",
                      )}
                    >
                      <span
                        className={cn(
                          "h-2 w-2 rounded-full",
                          edgeDetected ? "bg-[#34D399]" : "bg-white/50 animate-pulse",
                        )}
                      />
                      {edgeDetected ? "Document detected" : "Point at document or card"}
                    </div>

                    <div className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11.5px] font-medium bg-[#0F172A]/75 border border-white/15 text-white/85 backdrop-blur-md shadow-md">
                      <Sparkles className="h-3.5 w-3.5 text-[#60A5FA]" />
                      {edgeDetected ? "Keep your device steady" : "Smart auto-outline active"}
                    </div>
                  </div>
                )}
              </div>

              {/* Right-Side Quick Controls (Flash + Switch Camera, matching reference) */}
              {!cameraError && (
                <div className="absolute right-3 sm:right-4 top-1/2 -translate-y-1/2 z-20 flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={() => void toggleTorch()}
                    aria-label="Toggle flash"
                    title="Flash"
                    className={cn(
                      "flex h-10 w-10 items-center justify-center rounded-full backdrop-blur-xl border transition-all shadow-lg",
                      torchOn
                        ? "bg-amber-500/80 border-amber-300 text-white"
                        : "bg-[#0F172A]/75 border-white/15 text-white/90 hover:bg-white/15",
                    )}
                  >
                    <Zap className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setFacingMode((m) => (m === "environment" ? "user" : "environment"))}
                    aria-label="Switch camera"
                    title="Switch camera"
                    className="flex h-10 w-10 items-center justify-center rounded-full bg-[#0F172A]/75 backdrop-blur-xl border border-white/15 text-white/90 hover:bg-white/15 transition-all shadow-lg"
                  >
                    <RefreshCw className="h-4 w-4" />
                  </button>
                </div>
              )}

              {/* Bottom Region: Auto-Capture Countdown Pill + Frosted Dock */}
              <div className="relative z-20 px-3 sm:px-4 pb-[max(12px,env(safe-area-inset-bottom))] space-y-3">
                {/* Auto-Capture Pill */}
                {cameraReady && edgeDetected && stableFrames >= 2 && (
                  <div className="flex justify-center pointer-events-none">
                    <div className="inline-flex items-center gap-2.5 rounded-full bg-[#0F172A]/82 backdrop-blur-xl border border-white/15 px-4 py-2 text-xs font-semibold text-white shadow-xl">
                      <ScanLine className="h-3.5 w-3.5 text-[#60A5FA]" />
                      <span>Auto-capture in</span>
                      <div className="relative flex h-6 w-6 items-center justify-center">
                        <svg className="h-6 w-6 -rotate-90" viewBox="0 0 28 28">
                          <circle
                            cx="14"
                            cy="14"
                            r="11"
                            fill="none"
                            stroke="rgba(255,255,255,0.2)"
                            strokeWidth="2.5"
                          />
                          <circle
                            cx="14"
                            cy="14"
                            r="11"
                            fill="none"
                            stroke="#60A5FA"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            strokeDasharray={2 * Math.PI * 11}
                            strokeDashoffset={(1 - autoCapProgress) * (2 * Math.PI * 11)}
                            className="transition-all duration-100"
                          />
                        </svg>
                        <span className="absolute font-mono text-[9.5px] font-bold">
                          {autoCapSecondsLeft}s
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Frosted Bottom Action Dock (symmetric 5-slot grid keeps Capture strictly dead-center) */}
                <div className="rounded-3xl bg-slate-950/80 backdrop-blur-xl border border-white/15 px-3 sm:px-5 pt-3.5 pb-3 shadow-2xl space-y-3">
                  <div className="grid grid-cols-[1fr_1fr_auto_1fr_1fr] items-center gap-1">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex flex-col items-center justify-center gap-1 py-1 text-white/85 hover:text-white transition-colors"
                    >
                      <ImagePlus className="h-5 w-5" />
                      <span className="text-[11px] font-medium">Import</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void toggleTorch()}
                      className={cn(
                        "flex flex-col items-center justify-center gap-1 py-1 transition-colors",
                        torchOn ? "text-amber-300" : "text-white/85 hover:text-white",
                      )}
                    >
                      <Zap className="h-5 w-5" />
                      <span className="text-[11px] font-medium">Flash</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleCapturePhoto()}
                      disabled={!cameraReady}
                      aria-label="Capture slide"
                      className="flex flex-col items-center justify-center gap-1 px-2 -mt-2 disabled:opacity-45"
                    >
                      <span className="flex h-16 w-16 items-center justify-center rounded-full border-[3.5px] border-white bg-[#2563EB] text-white shadow-[0_0_24px_rgba(37,99,235,0.65)] transition-transform active:scale-95">
                        <Camera className="h-6 w-6" />
                      </span>
                      <span className="text-[11px] font-semibold text-white">Capture</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setFacingMode((m) => (m === "environment" ? "user" : "environment"))}
                      className="flex flex-col items-center justify-center gap-1 py-1 text-white/85 hover:text-white transition-colors"
                    >
                      <RefreshCw className="h-5 w-5" />
                      <span className="text-[11px] font-medium">Switch</span>
                    </button>

                    <div className="flex items-center justify-center">
                      {slides.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setStage("deck")}
                          className="flex flex-col items-center justify-center gap-1 py-1 text-[#60A5FA] hover:text-white transition-colors"
                        >
                          <Check className="h-5 w-5" />
                          <span className="text-[11px] font-semibold">Done ({slides.length})</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Auto-Enhance Toggle Sub-row */}
                  <div className="flex items-center justify-between rounded-2xl bg-white/6 border border-white/8 px-3.5 py-2">
                    <div className="flex items-center gap-2 text-xs text-white/90 font-medium">
                      <Wand2 className="h-4 w-4 text-[#60A5FA]" />
                      <span>Auto-enhance (OCR Crisp) {autoEnhance ? "enabled" : "off"}</span>
                    </div>
                    <Switch
                      checked={autoEnhance}
                      onCheckedChange={setAutoEnhance}
                      aria-label="Toggle auto-enhance OCR filter"
                    />
                  </div>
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
              className="flex-1 flex flex-col justify-between overflow-hidden bg-slate-950 p-4 pt-[max(14px,env(safe-area-inset-top))] pb-[max(14px,env(safe-area-inset-bottom))] gap-3"
            >
              {/* Crop Header */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-white/85 font-medium">
                  <Crop className="h-4 w-4 text-[#60A5FA]" />
                  <DialogTitle className="text-sm font-bold text-white">
                    Adjust Corners &amp; OCR Clarity
                  </DialogTitle>
                </div>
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
                    Reset
                  </Button>
                  <button
                    type="button"
                    onClick={() => onOpenChange(false)}
                    aria-label="Close scanner"
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 hover:bg-white/20 text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Interactive Corner Crop Area */}
              <div className="relative flex-1 min-h-0 flex items-center justify-center overflow-hidden">
                <div
                  ref={cropStageRef}
                  className="relative inline-block max-h-full touch-none select-none overflow-hidden rounded-2xl shadow-2xl"
                >
                  <img
                    src={draftFrame.dataUrl}
                    alt="Captured frame for corner alignment"
                    className="block max-h-[54dvh] sm:max-h-[48vh] w-auto object-contain select-none"
                    draggable={false}
                  />
                  <svg
                    viewBox="0 0 100 100"
                    preserveAspectRatio="none"
                    className="pointer-events-none absolute inset-0 h-full w-full"
                  >
                    <path d={maskHolePath(draftQuad)} fill="rgba(5, 8, 20, 0.56)" fillRule="evenodd" />
                    <polygon
                      points={quadPointsString(draftQuad)}
                      fill="rgba(96, 165, 250, 0.08)"
                      stroke="#60A5FA"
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
                      style={{ left: `${pt.x * 100}%`, top: `${pt.y * 100}%` }}
                      className={cn(
                        "absolute -translate-x-1/2 -translate-y-1/2 h-8 w-8 rounded-full border-2 border-white bg-[#2563EB] shadow-lg flex items-center justify-center cursor-grab active:cursor-grabbing transition-transform",
                        draggingCorner === idx && "scale-125 bg-[#E11D97]",
                      )}
                    >
                      <span className="h-2.5 w-2.5 rounded-full bg-white" />
                    </button>
                  ))}
                </div>
              </div>

              {/* Filter Chips + Actions */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Wand2 className="h-3.5 w-3.5 text-[#60A5FA] mr-1" />
                  {FILTER_LABELS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setDraftFilter(f.id)}
                      className={cn(
                        "rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all",
                        draftFilter === f.id
                          ? "bg-[#2563EB] text-white shadow-md"
                          : "bg-white/10 text-white/75 hover:bg-white/20",
                      )}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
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
                      {warping ? (
                        <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
                      ) : (
                        <Plus className="h-4 w-4 mr-1.5" />
                      )}
                      Next Page
                    </Button>
                    <Button
                      type="button"
                      disabled={warping}
                      onClick={() => void commitCroppedSlide(false)}
                      className="rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold"
                    >
                      {warping ? (
                        <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
                      ) : (
                        <Check className="h-4 w-4 mr-1.5" />
                      )}
                      {editingSlideId ? "Update Slide" : "Crop & Review"}
                    </Button>
                  </div>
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
              className="flex-1 flex flex-col overflow-hidden bg-card text-foreground"
            >
              {/* Deck Header */}
              <div className="flex items-center justify-between gap-3 px-5 py-4 pt-[max(14px,env(safe-area-inset-top))] border-b border-border/60 shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2563EB] text-white">
                    <ScanLine className="h-4.5 w-4.5" />
                  </span>
                  <div className="min-w-0">
                    <DialogTitle className="text-base font-bold text-foreground">
                      Prepared Document ({slides.length})
                    </DialogTitle>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {ocrPendingCount > 0
                        ? `Extracting OCR text (${ocrPendingCount} remaining)…`
                        : combinedOcrText
                          ? "OCR text extracted — searchable PDF / editable DOCX ready"
                          : "Perspective-cropped slides ready for SRGEC"}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenChange(false)}
                  aria-label="Close scanner"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary hover:bg-secondary/80 text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Scrollable Deck Body */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-bold">Slides ({slides.length})</p>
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
                      className="rounded-full h-8 text-xs bg-[#2563EB] hover:bg-[#1D4ED8] text-white"
                    >
                      <Camera className="h-3.5 w-3.5 mr-1" />
                      Capture More
                    </Button>
                  </div>
                </div>

                {slides.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-border py-10 text-center text-sm text-muted-foreground">
                    No slides captured yet. Tap &ldquo;Capture More&rdquo; to scan a document.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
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
                          {slide.ocrStatus === "pending" ? (
                            <span className="absolute bottom-1.5 right-1.5 rounded-full bg-[#2563EB]/90 px-2 py-0.5 text-[9.5px] font-semibold text-white inline-flex items-center gap-1">
                              <Loader2 className="h-2.5 w-2.5 animate-spin" /> OCR
                            </span>
                          ) : slide.ocrText ? (
                            <span className="absolute bottom-1.5 right-1.5 rounded-full bg-[#10B981]/90 px-2 py-0.5 text-[9.5px] font-semibold text-white">
                              OCR Ready
                            </span>
                          ) : null}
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
                              className="rounded-lg px-2 py-1 text-[11px] font-medium text-[#2563EB] hover:bg-blue-500/10"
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

                {/* OCR Extracted Text Viewer + Copy */}
                {slides.length > 0 && (
                  <div className="rounded-2xl border border-border/80 bg-secondary/25 p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setOcrExpanded((v) => !v)}
                        className="text-xs font-bold text-foreground inline-flex items-center gap-1.5"
                      >
                        <Sparkles className="h-3.5 w-3.5 text-[#2563EB]" />
                        Extracted OCR Text ({combinedOcrText ? `${combinedOcrText.length} chars` : ocrPendingCount > 0 ? "Scanning…" : "None detected"})
                      </button>
                      <div className="flex items-center gap-1.5">
                        {combinedOcrText && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={async () => {
                              await navigator.clipboard.writeText(combinedOcrText);
                              toast.success("Extracted OCR text copied");
                            }}
                            className="h-7 rounded-lg text-[11px]"
                          >
                            <Copy className="h-3 w-3 mr-1" />
                            Copy Text
                          </Button>
                        )}
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => setOcrExpanded((v) => !v)}
                          className="h-7 rounded-lg text-[11px]"
                        >
                          {ocrExpanded ? "Hide" : "View"}
                        </Button>
                      </div>
                    </div>
                    {ocrExpanded && (
                      <Textarea
                        readOnly
                        rows={4}
                        value={
                          combinedOcrText ||
                          (ocrPendingCount > 0
                            ? "Recognizing text from scanned image…"
                            : "No readable text found in capture.")
                        }
                        className="text-xs bg-background resize-none"
                      />
                    )}
                  </div>
                )}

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
                              ? "border-[#2563EB] bg-blue-500/10 shadow-sm ring-1 ring-blue-500/40"
                              : "border-border/70 bg-secondary/30 hover:bg-secondary/60",
                          )}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-bold">{fmt.label}</span>
                            <FileText className={cn("h-4 w-4", active ? "text-[#2563EB]" : "text-muted-foreground")} />
                          </div>
                          <p className="mt-1 text-[10px] text-muted-foreground">{fmt.desc}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Filename + Username */}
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
                      className="h-11 rounded-xl"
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
                      className="h-11 rounded-xl"
                    />
                  </div>
                </div>

                {transferProgress.active && (
                  <div className="rounded-2xl border border-blue-500/30 bg-blue-500/5 p-3 space-y-2">
                    <div className="flex justify-between text-xs font-medium">
                      <span>Sending scanned document to SRGEC…</span>
                      <span className="text-[#2563EB] font-bold">{transferProgress.progress}%</span>
                    </div>
                    <Progress value={transferProgress.progress} className="h-2" />
                  </div>
                )}
              </div>

              {/* Sticky Footer Action Bar */}
              <div className="flex flex-wrap items-center justify-end gap-2.5 px-5 py-3.5 pb-[max(14px,env(safe-area-inset-bottom))] border-t border-border/60 bg-card shrink-0">
                {onAttachFiles && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={submitting || slides.length === 0}
                    onClick={() => void handleSubmit("attach")}
                    className="rounded-full h-10 px-4 text-xs font-semibold"
                  >
                    <Sparkles className="h-3.5 w-3.5 mr-1.5" />
                    Add to Send Box
                  </Button>
                )}
                <Button
                  type="button"
                  disabled={submitting || transferProgress.active || slides.length === 0}
                  onClick={() => void handleSubmit("send")}
                  className="rounded-full h-10 px-5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
                      Preparing…
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4 mr-1.5" />
                      Send {outputFormat.toUpperCase()} to SRGEC
                    </>
                  )}
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </DialogContent>
    </Dialog>
  );
};
