import { supabase } from "@/integrations/supabase/client";
import { getFileSecurityIssue } from "@/utils/fileTransfer.utils";
import { P2P_LIMITS, validateP2PBatch } from "@/lib/transferLimits";

export const P2P_CHANNEL_COUNT = 4;
export const CHUNK_SIZE_STANDARD = 64 * 1024; // 64 KB
export const CHUNK_SIZE_LARGE = 128 * 1024; // 128 KB for >100 MB files
export const HIGH_WATERMARK_BYTES = 4 * 1024 * 1024; // 4 MB
export const LOW_WATERMARK_BYTES = 1 * 1024 * 1024; // 1 MB
export const FRAME_HEADER_BYTES = 12; // 4B Uint32 fileIndex + 8B BigUint64 offset

const MAX_ROOMS_PER_HOUR = 15;
const ROOM_RATE_KEY = "synknode_p2p_room_rate_v1";

export interface P2PFileManifest {
  index: number;
  name: string;
  size: number;
  type: string;
  securityIssue: string | null;
}

export type P2PConnectionKind = "direct" | "relay" | "unknown";

export type P2PControlMsg =
  | { type: "MANIFEST"; files: P2PFileManifest[]; senderName: string }
  | { type: "FILE_START"; index: number; name: string; size: number; mime: string }
  | { type: "FILE_END"; index: number; totalBytes: number }
  | { type: "FILE_ACK"; index: number }
  | { type: "RELAY_BLOCKED"; reason: string }
  | { type: "TRANSFER_COMPLETE" };

export interface P2PTransferStats {
  state: "idle" | "waiting" | "connecting" | "connected" | "transferring" | "completed" | "error";
  connectionKind: P2PConnectionKind;
  currentFileIndex: number;
  currentFileName: string;
  totalFiles: number;
  totalBytes: number;
  transferredBytes: number;
  speedBytesPerSec: number;
  etaSeconds: number;
  errorMessage?: string;
}

export function generateRoomCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const rand = crypto.getRandomValues(new Uint8Array(6));
  return `SN-${Array.from(rand, (b) => chars[b % chars.length]).join("")}`;
}

export function generateUrlHashKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function buildRoomShareUrl(roomCode: string, hashKey: string): string {
  if (typeof window === "undefined") return `/?room=${roomCode}#key=${hashKey}`;
  return `${window.location.origin}/?room=${encodeURIComponent(roomCode)}#key=${encodeURIComponent(hashKey)}`;
}

/** Encodes a 12-byte offset header + payload for unordered 4-channel striping. */
export function encodeChunkFrame(fileIndex: number, byteOffset: number, payload: ArrayBuffer): ArrayBuffer {
  const out = new ArrayBuffer(FRAME_HEADER_BYTES + payload.byteLength);
  const view = new DataView(out);
  view.setUint32(0, fileIndex, true);
  view.setBigUint64(4, BigInt(byteOffset), true);
  new Uint8Array(out, FRAME_HEADER_BYTES).set(new Uint8Array(payload));
  return out;
}

/** Decodes a 12-byte offset frame received over an unordered DataChannel. */
export function decodeChunkFrame(buffer: ArrayBuffer): {
  fileIndex: number;
  byteOffset: number;
  payload: Uint8Array;
} {
  if (buffer.byteLength < FRAME_HEADER_BYTES) {
    throw new Error("Corrupted P2P chunk frame header");
  }
  const view = new DataView(buffer);
  const fileIndex = view.getUint32(0, true);
  const byteOffset = Number(view.getBigUint64(4, true));
  const payload = new Uint8Array(buffer, FRAME_HEADER_BYTES);
  return { fileIndex, byteOffset, payload };
}

export function pickChunkSize(fileSize: number): number {
  return fileSize > 100 * 1024 * 1024 ? CHUNK_SIZE_LARGE : CHUNK_SIZE_STANDARD;
}

export function checkRoomCreationRateLimit(): boolean {
  try {
    const now = Date.now();
    const raw = localStorage.getItem(ROOM_RATE_KEY);
    const stamps: number[] = raw ? JSON.parse(raw) : [];
    const recent = stamps.filter((ts) => now - ts < 3600_000);
    if (recent.length >= MAX_ROOMS_PER_HOUR) return false;
    recent.push(now);
    localStorage.setItem(ROOM_RATE_KEY, JSON.stringify(recent));
    return true;
  } catch {
    return true;
  }
}

export async function registerP2PRoomManifest(params: {
  roomCode: string;
  senderName: string;
  deviceId: string;
  files: File[];
}): Promise<{ persisted: boolean }> {
  const validation = validateP2PBatch(params.files);
  if (!validation.valid) {
    throw new Error(validation.errors[0]);
  }

  try {
    const { data: room, error: roomErr } = await supabase
      .from("rooms")
      .insert({
        room_code: params.roomCode,
        creator_device_id: params.deviceId,
        sender_name: params.senderName.trim(),
      })
      .select("id")
      .single();

    if (roomErr || !room) return { persisted: false };

    const rows = params.files.map((f, idx) => ({
      room_id: room.id,
      file_name: f.name.slice(0, 255),
      file_size: f.size,
      file_type: f.type || "application/octet-stream",
      file_order: idx,
    }));

    const { error: filesErr } = await supabase.from("room_files").insert(rows);
    return { persisted: !filesErr };
  } catch {
    return { persisted: false };
  }
}

const ICE_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
    { urls: "stun:stun.cloudflare.com:3478" },
  ],
};

async function detectConnectionKind(pc: RTCPeerConnection): Promise<P2PConnectionKind> {
  try {
    const stats = await pc.getStats();
    let activeLocalId = "";
    stats.forEach((report) => {
      if (report.type === "candidate-pair" && (report.nominated || report.state === "succeeded")) {
        activeLocalId = report.localCandidateId || "";
      }
    });
    if (!activeLocalId) return "unknown";
    const local = stats.get(activeLocalId) as { candidateType?: string } | undefined;
    if (!local?.candidateType) return "unknown";
    return local.candidateType === "relay" ? "relay" : "direct";
  } catch {
    return "unknown";
  }
}

async function waitBufferedAmountLow(dc: RTCDataChannel): Promise<void> {
  if (dc.bufferedAmount <= HIGH_WATERMARK_BYTES) return;
  await new Promise<void>((resolve, reject) => {
    const onLow = () => {
      cleanup();
      resolve();
    };
    const onClose = () => {
      cleanup();
      reject(new Error("DataChannel closed during transfer"));
    };
    const cleanup = () => {
      dc.removeEventListener("bufferedamountlow", onLow);
      dc.removeEventListener("close", onClose);
    };
    dc.addEventListener("bufferedamountlow", onLow);
    dc.addEventListener("close", onClose);
  });
}

function safeFileName(raw: string): string {
  return raw.replace(/[\\/:*?"<>|]+/g, "_").slice(0, 240) || "synknode-file";
}

export interface FileSystemDirectoryHandleLike {
  getFileHandle(name: string, options?: { create?: boolean }): Promise<{
    createWritable(): Promise<{
      seek(position: number): Promise<void>;
      write(data: BufferSource | Blob | string): Promise<void>;
      close(): Promise<void>;
    }>;
  }>;
}

export interface P2PSessionHandle {
  stop: () => void;
}

/**
 * Starts the Sender P2P Room host using Ephemeral Supabase Realtime Broadcast signaling,
 * 4 parallel unordered RTCDataChannels, 12-byte offset framing, and sequential multiplexing.
 */
export function startP2PSenderRoom(params: {
  roomCode: string;
  senderName: string;
  files: File[];
  onStats: (stats: P2PTransferStats) => void;
}): P2PSessionHandle {
  const { roomCode, senderName, files, onStats } = params;
  const totalBytes = files.reduce((s, f) => s + f.size, 0);
  const manifest: P2PFileManifest[] = files.map((f, idx) => ({
    index: idx,
    name: f.name,
    size: f.size,
    type: f.type || "application/octet-stream",
    securityIssue: getFileSecurityIssue(f),
  }));

  let pc: RTCPeerConnection | null = null;
  let aborted = false;
  const ackWaiters = new Map<number, () => void>();

  const emit = (patch: Partial<P2PTransferStats>) => {
    onStats({
      state: "waiting",
      connectionKind: "unknown",
      currentFileIndex: 0,
      currentFileName: files[0]?.name || "",
      totalFiles: files.length,
      totalBytes,
      transferredBytes: 0,
      speedBytesPerSec: 0,
      etaSeconds: 0,
      ...patch,
    });
  };

  emit({ state: "waiting" });

  const channel = supabase.channel(`p2p-room:${roomCode}`, {
    config: { broadcast: { self: false } },
  });

  const startStreaming = async (ctrl: RTCDataChannel, dataChannels: RTCDataChannel[], connKind: P2PConnectionKind) => {
    if (connKind === "relay" && totalBytes > P2P_LIMITS.TURN_RELAY_MAX_BYTES) {
      const reason = "Direct P2P connection is required for transfers over 500 MB (disable VPN or strict firewall).";
      ctrl.send(JSON.stringify({ type: "RELAY_BLOCKED", reason } satisfies P2PControlMsg));
      emit({ state: "error", connectionKind: "relay", errorMessage: reason });
      return;
    }

    ctrl.send(JSON.stringify({ type: "MANIFEST", files: manifest, senderName } satisfies P2PControlMsg));

    let sentBytes = 0;
    let emaSpeed = 0;
    let lastSpeedTime = performance.now();
    let lastSpeedBytes = 0;

    for (let fileIdx = 0; fileIdx < files.length; fileIdx++) {
      if (aborted) return;
      const file = files[fileIdx];
      const chunkSize = pickChunkSize(file.size);

      ctrl.send(
        JSON.stringify({
          type: "FILE_START",
          index: fileIdx,
          name: file.name,
          size: file.size,
          mime: file.type || "application/octet-stream",
        } satisfies P2PControlMsg),
      );

      let chunkSeq = 0;
      for (let offset = 0; offset < file.size; offset += chunkSize) {
        if (aborted) return;
        const dc = dataChannels[chunkSeq % dataChannels.length];
        chunkSeq++;

        await waitBufferedAmountLow(dc);
        const slice = await file.slice(offset, offset + chunkSize).arrayBuffer();
        const frame = encodeChunkFrame(fileIdx, offset, slice);
        dc.send(frame);

        sentBytes += slice.byteLength;
        const now = performance.now();
        const dt = (now - lastSpeedTime) / 1000;
        if (dt >= 0.25) {
          const inst = (sentBytes - lastSpeedBytes) / dt;
          emaSpeed = emaSpeed === 0 ? inst : 0.7 * emaSpeed + 0.3 * inst;
          lastSpeedTime = now;
          lastSpeedBytes = sentBytes;
          const remaining = Math.max(0, totalBytes - sentBytes);
          emit({
            state: "transferring",
            connectionKind: connKind,
            currentFileIndex: fileIdx,
            currentFileName: file.name,
            transferredBytes: sentBytes,
            speedBytesPerSec: emaSpeed,
            etaSeconds: emaSpeed > 0 ? Math.ceil(remaining / emaSpeed) : 0,
          });
        }
      }

      ctrl.send(JSON.stringify({ type: "FILE_END", index: fileIdx, totalBytes: file.size } satisfies P2PControlMsg));

      // Wait for receiver ACK before advancing to next file (sequential multiplexing)
      await new Promise<void>((resolve) => {
        ackWaiters.set(fileIdx, resolve);
      });
    }

    ctrl.send(JSON.stringify({ type: "TRANSFER_COMPLETE" } satisfies P2PControlMsg));
    emit({
      state: "completed",
      connectionKind: connKind,
      currentFileIndex: files.length - 1,
      currentFileName: files[files.length - 1]?.name || "",
      transferredBytes: totalBytes,
      speedBytesPerSec: emaSpeed,
      etaSeconds: 0,
    });
  };

  channel
    .on("broadcast", { event: "signal" }, async ({ payload }) => {
      if (aborted) return;
      const msg = payload as { kind: string; sdp?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit };
      try {
        if (msg.kind === "peer-join") {
          pc?.close();
          pc = new RTCPeerConnection(ICE_CONFIG);
          emit({ state: "connecting" });

          const ctrl = pc.createDataChannel("ctrl", { ordered: true });
          const dataChannels: RTCDataChannel[] = [];
          for (let i = 0; i < P2P_CHANNEL_COUNT; i++) {
            const dc = pc.createDataChannel(`data-${i}`, { ordered: false });
            dc.binaryType = "arraybuffer";
            dc.bufferedAmountLowThreshold = LOW_WATERMARK_BYTES;
            dataChannels.push(dc);
          }

          let openChannels = 0;
          let started = false;
          const tryBegin = async () => {
            if (started || ctrl.readyState !== "open" || openChannels < dataChannels.length) return;
            started = true;
            const kind = await detectConnectionKind(pc!);
            emit({ state: "connected", connectionKind: kind });
            void startStreaming(ctrl, dataChannels, kind);
          };

          ctrl.onopen = () => void tryBegin();
          ctrl.onmessage = (ev) => {
            try {
              const parsed = JSON.parse(String(ev.data)) as P2PControlMsg;
              if (parsed.type === "FILE_ACK") {
                const waiter = ackWaiters.get(parsed.index);
                if (waiter) {
                  ackWaiters.delete(parsed.index);
                  waiter();
                }
              }
            } catch {
              // Ignore malformed control frame
            }
          };

          for (const dc of dataChannels) {
            dc.onopen = () => {
              openChannels++;
              void tryBegin();
            };
          }

          pc.onicecandidate = (ev) => {
            if (ev.candidate) {
              void channel.send({
                type: "broadcast",
                event: "signal",
                payload: { kind: "ice", candidate: ev.candidate.toJSON() },
              });
            }
          };

          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          await channel.send({
            type: "broadcast",
            event: "signal",
            payload: { kind: "offer", sdp: offer },
          });
        } else if (msg.kind === "answer" && msg.sdp && pc) {
          await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
        } else if (msg.kind === "ice" && msg.candidate && pc) {
          await pc.addIceCandidate(new RTCIceCandidate(msg.candidate));
        }
      } catch (err) {
        emit({
          state: "error",
          errorMessage: err instanceof Error ? err.message : "WebRTC signaling failed",
        });
      }
    })
    .subscribe();

  return {
    stop: () => {
      aborted = true;
      pc?.close();
      pc = null;
      void supabase.removeChannel(channel);
    },
  };
}

/**
 * Joins a Sender P2P Room via ephemeral Realtime Broadcast and writes incoming
 * 4-channel striped chunks directly to disk (when directory handle is given) or Blob download.
 */
export function joinP2PRoomReceiver(params: {
  roomCode: string;
  directoryHandle?: FileSystemDirectoryHandleLike | null;
  onManifest: (manifest: P2PFileManifest[], senderName: string) => void;
  onStats: (stats: P2PTransferStats) => void;
  onFallbackFileReady?: (file: File) => void;
}): P2PSessionHandle {
  const { roomCode, directoryHandle, onManifest, onStats, onFallbackFileReady } = params;
  let aborted = false;
  const pc = new RTCPeerConnection(ICE_CONFIG);
  let ctrlChannel: RTCDataChannel | null = null;
  let connKind: P2PConnectionKind = "unknown";

  let manifestFiles: P2PFileManifest[] = [];
  let totalBytes = 0;
  let receivedBytes = 0;
  let emaSpeed = 0;
  let lastSpeedTime = performance.now();
  let lastSpeedBytes = 0;

  interface ActiveWriter {
    index: number;
    name: string;
    mime: string;
    size: number;
    diskWritable?: {
      seek(pos: number): Promise<void>;
      write(data: BufferSource | Blob | string): Promise<void>;
      close(): Promise<void>;
    };
    writeChain: Promise<void>;
    memoryParts: Array<{ offset: number; data: Uint8Array }>;
  }
  const writers = new Map<number, ActiveWriter>();

  const emit = (patch: Partial<P2PTransferStats>) => {
    onStats({
      state: "connecting",
      connectionKind: connKind,
      currentFileIndex: 0,
      currentFileName: "",
      totalFiles: manifestFiles.length,
      totalBytes,
      transferredBytes: receivedBytes,
      speedBytesPerSec: emaSpeed,
      etaSeconds: 0,
      ...patch,
    });
  };

  const handleDataFrame = (buf: ArrayBuffer) => {
    const { fileIndex, byteOffset, payload } = decodeChunkFrame(buf);
    const writer = writers.get(fileIndex);
    if (!writer) return;

    receivedBytes += payload.byteLength;
    const now = performance.now();
    const dt = (now - lastSpeedTime) / 1000;
    if (dt >= 0.25) {
      const inst = (receivedBytes - lastSpeedBytes) / dt;
      emaSpeed = emaSpeed === 0 ? inst : 0.7 * emaSpeed + 0.3 * inst;
      lastSpeedTime = now;
      lastSpeedBytes = receivedBytes;
      const remaining = Math.max(0, totalBytes - receivedBytes);
      emit({
        state: "transferring",
        currentFileIndex: fileIndex,
        currentFileName: writer.name,
        etaSeconds: emaSpeed > 0 ? Math.ceil(remaining / emaSpeed) : 0,
      });
    }

    if (writer.diskWritable) {
      const copy = new Uint8Array(payload);
      writer.writeChain = writer.writeChain.then(async () => {
        await writer.diskWritable!.seek(byteOffset);
        await writer.diskWritable!.write(copy);
      });
    } else {
      writer.memoryParts.push({ offset: byteOffset, data: new Uint8Array(payload) });
    }
  };

  const handleControl = async (msg: P2PControlMsg) => {
    if (msg.type === "MANIFEST") {
      manifestFiles = msg.files;
      totalBytes = msg.files.reduce((s, f) => s + f.size, 0);
      onManifest(msg.files, msg.senderName);
      connKind = await detectConnectionKind(pc);
      emit({ state: "connected" });
    } else if (msg.type === "FILE_START") {
      let diskWritable: ActiveWriter["diskWritable"];
      if (directoryHandle) {
        const fh = await directoryHandle.getFileHandle(safeFileName(msg.name), { create: true });
        diskWritable = await fh.createWritable();
      }
      writers.set(msg.index, {
        index: msg.index,
        name: msg.name,
        mime: msg.mime,
        size: msg.size,
        diskWritable,
        writeChain: Promise.resolve(),
        memoryParts: [],
      });
      emit({
        state: "transferring",
        currentFileIndex: msg.index,
        currentFileName: msg.name,
      });
    } else if (msg.type === "FILE_END") {
      const writer = writers.get(msg.index);
      if (writer) {
        await writer.writeChain;
        if (writer.diskWritable) {
          await writer.diskWritable.close();
        } else {
          writer.memoryParts.sort((a, b) => a.offset - b.offset);
          const blob = new Blob(
            writer.memoryParts.map((p) => p.data),
            { type: writer.mime },
          );
          const file = new File([blob], safeFileName(writer.name), { type: writer.mime });
          if (onFallbackFileReady) {
            onFallbackFileReady(file);
          } else {
            const url = URL.createObjectURL(file);
            const a = document.createElement("a");
            a.href = url;
            a.download = file.name;
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 10000);
          }
        }
        writers.delete(msg.index);
      }
      ctrlChannel?.send(JSON.stringify({ type: "FILE_ACK", index: msg.index } satisfies P2PControlMsg));
    } else if (msg.type === "RELAY_BLOCKED") {
      emit({ state: "error", connectionKind: "relay", errorMessage: msg.reason });
    } else if (msg.type === "TRANSFER_COMPLETE") {
      emit({ state: "completed", transferredBytes: totalBytes, etaSeconds: 0 });
    }
  };

  pc.ondatachannel = (ev) => {
    const ch = ev.channel;
    ch.binaryType = "arraybuffer";
    if (ch.label === "ctrl") {
      ctrlChannel = ch;
      ch.onmessage = (e) => {
        try {
          void handleControl(JSON.parse(String(e.data)) as P2PControlMsg);
        } catch {
          // Ignore malformed control payload
        }
      };
    } else {
      ch.onmessage = (e) => {
        if (e.data instanceof ArrayBuffer) {
          handleDataFrame(e.data);
        } else if (e.data instanceof Blob) {
          void e.data.arrayBuffer().then(handleDataFrame);
        }
      };
    }
  };

  const channel = supabase.channel(`p2p-room:${roomCode}`, {
    config: { broadcast: { self: false } },
  });

  pc.onicecandidate = (ev) => {
    if (ev.candidate) {
      void channel.send({
        type: "broadcast",
        event: "signal",
        payload: { kind: "ice", candidate: ev.candidate.toJSON() },
      });
    }
  };

  channel
    .on("broadcast", { event: "signal" }, async ({ payload }) => {
      if (aborted) return;
      const msg = payload as { kind: string; sdp?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit };
      try {
        if (msg.kind === "offer" && msg.sdp) {
          await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          await channel.send({
            type: "broadcast",
            event: "signal",
            payload: { kind: "answer", sdp: answer },
          });
          connKind = await detectConnectionKind(pc);
          emit({ state: "connected", connectionKind: connKind });
        } else if (msg.kind === "ice" && msg.candidate) {
          await pc.addIceCandidate(new RTCIceCandidate(msg.candidate));
        }
      } catch (err) {
        emit({
          state: "error",
          errorMessage: err instanceof Error ? err.message : "Could not connect to P2P room",
        });
      }
    })
    .subscribe((status) => {
      if (status === "SUBSCRIBED") {
        void channel.send({
          type: "broadcast",
          event: "signal",
          payload: { kind: "peer-join" },
        });
      }
    });

  return {
    stop: () => {
      aborted = true;
      pc.close();
      void supabase.removeChannel(channel);
    },
  };
}
