import React, { createContext, useCallback, useContext, useState } from "react";
import { DocumentScannerDialog } from "@/components/scanner/DocumentScannerDialog";

interface ScannerContextType {
  openScanner: () => void;
  closeScanner: () => void;
  pendingScanFiles: File[];
  consumePendingScanFiles: () => File[];
}

const ScannerContext = createContext<ScannerContextType | undefined>(undefined);

export const ScannerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [open, setOpen] = useState(false);
  const [pendingScanFiles, setPendingScanFiles] = useState<File[]>([]);

  const openScanner = useCallback(() => setOpen(true), []);
  const closeScanner = useCallback(() => setOpen(false), []);

  const handleAttachFiles = useCallback((files: File[]) => {
    setPendingScanFiles((prev) => [...prev, ...files]);
  }, []);

  const consumePendingScanFiles = useCallback(() => {
    const taken = pendingScanFiles;
    setPendingScanFiles([]);
    return taken;
  }, [pendingScanFiles]);

  return (
    <ScannerContext.Provider
      value={{
        openScanner,
        closeScanner,
        pendingScanFiles,
        consumePendingScanFiles,
      }}
    >
      {children}
      <DocumentScannerDialog
        open={open}
        onOpenChange={setOpen}
        onAttachFiles={handleAttachFiles}
      />
    </ScannerContext.Provider>
  );
};

export const useScanner = () => {
  const ctx = useContext(ScannerContext);
  if (!ctx) throw new Error("useScanner must be used within ScannerProvider");
  return ctx;
};
