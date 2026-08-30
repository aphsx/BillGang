"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, ChevronLeft, FileImage, Images, Upload } from "lucide-react";
import { Webcam, type WebcamHandle } from "react-webcam-kit";

export function ReceiptCapture({
  onFile,
  onCancel,
  disabled = false,
  autoOpenCamera = false,
}: {
  onFile: (file: File) => void;
  onCancel?: () => void;
  disabled?: boolean;
  autoOpenCamera?: boolean;
}) {
  const webcamRef = useRef<WebcamHandle>(null);
  const [cameraOpen, setCameraOpen] = useState(autoOpenCamera);
  const [cameraError, setCameraError] = useState("");

  useEffect(() => {
    if (autoOpenCamera) setCameraOpen(true);
  }, [autoOpenCamera]);

  function closeCamera(notify = false) {
    webcamRef.current?.stop();
    setCameraOpen(false);
    setCameraError("");
    if (notify) onCancel?.();
  }

  async function capture() {
    const blob = await webcamRef.current?.getScreenshotBlob({
      format: "image/jpeg",
      quality: 0.9,
      width: 1600,
    });
    if (!blob) {
      setCameraError("Could not capture an image. Please try again.");
      return;
    }
    closeCamera();
    onFile(new File([blob], "receipt.jpg", { type: "image/jpeg" }));
  }

  function chooseFile(file?: File) {
    if (!file) return;
    closeCamera();
    onFile(file);
  }

  if (cameraOpen) {
    return (
      <div className="fixed inset-0 z-50 overflow-hidden bg-[#090b12]" role="dialog" aria-label="Scan receipt">
        <Webcam
          ref={webcamRef}
          audio={false}
          startOnMount
          videoConstraints={{
            width: { ideal: 1280 },
            height: { ideal: 960 },
            facingMode: { ideal: "environment" },
          }}
          onError={(camera) =>
            setCameraError("message" in camera ? camera.message : "Could not access the camera.")
          }
          fallback={
            <div className="grid h-full place-items-center p-6 text-center text-sm text-white/80">
              <div>
                <Camera className="mx-auto mb-3 text-white/60" size={34} />
                Camera is not available in this browser.
              </div>
            </div>
          }
          className="h-full w-full object-cover"
        />
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_bottom,rgba(0,0,0,0.7),transparent_24%,transparent_65%,rgba(0,0,0,0.82))]" />
        <div className="absolute inset-x-0 top-0 flex items-center justify-between px-5 pb-12 pt-5 text-white">
          <button
            type="button"
            className="pointer-events-auto grid h-11 w-11 place-items-center rounded-full bg-black/30"
            onClick={() => closeCamera(true)}
            aria-label="Close camera"
          >
            <ChevronLeft size={24} />
          </button>
          <div className="text-center">
            <strong className="block text-base">Scan receipt</strong>
            <span className="text-xs text-white/70">Take a clear photo of the whole receipt</span>
          </div>
          <button
            type="button"
            className="pointer-events-auto rounded-full bg-black/30 px-3 py-2 text-sm font-bold text-white"
            onClick={() => closeCamera(true)}
          >
            Cancel
          </button>
        </div>
        <div className="pointer-events-none absolute inset-x-8 top-1/2 mx-auto aspect-[3/4] max-w-sm -translate-y-1/2 rounded-2xl border border-white/35">
          <span className="absolute -left-0.5 -top-0.5 h-10 w-10 rounded-tl-2xl border-l-4 border-t-4 border-white" />
          <span className="absolute -right-0.5 -top-0.5 h-10 w-10 rounded-tr-2xl border-r-4 border-t-4 border-white" />
          <span className="absolute -bottom-0.5 -left-0.5 h-10 w-10 rounded-bl-2xl border-b-4 border-l-4 border-white" />
          <span className="absolute -bottom-0.5 -right-0.5 h-10 w-10 rounded-br-2xl border-b-4 border-r-4 border-white" />
          <span className="absolute inset-x-0 top-5 text-center text-xs font-semibold text-white/90">
            Fit the entire receipt inside the frame
          </span>
        </div>
        {cameraError && (
          <div className="absolute inset-x-5 bottom-40 rounded-2xl bg-red-600/90 px-4 py-3 text-center text-sm text-white">
            {cameraError}
          </div>
        )}
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-center gap-10 px-6 pb-9 pt-24">
          <label
            className="grid cursor-pointer justify-items-center gap-2 text-xs font-semibold text-white"
            aria-label="Choose photo from album"
          >
            <input
              className="sr-only"
              type="file"
              accept="image/*"
              onChange={(event) => chooseFile(event.target.files?.[0])}
            />
            <span className="grid h-14 w-14 place-items-center rounded-full bg-black/35 ring-1 ring-white/50">
              <Images size={22} />
            </span>
            Gallery
          </label>
          <button
            type="button"
            className="grid h-20 w-20 place-items-center rounded-full border-4 border-white bg-white/25 text-white shadow-lg"
            onClick={() => void capture()}
            aria-label="Take photo"
          >
            <span className="grid h-14 w-14 place-items-center rounded-full bg-white text-[#090b12]">
              <Camera size={28} />
            </span>
          </button>
          <div className="grid w-14 justify-items-center gap-2 text-xs font-semibold text-white">
            <span className="grid h-14 w-14 place-items-center rounded-full bg-black/35 ring-1 ring-white/20">
              <FileImage size={21} />
            </span>
            Clear photo
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-3 rounded-2xl border border-dashed border-blue/35 bg-indigo-50 p-5">
      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 flex-none place-items-center rounded-xl bg-soft text-blue">
          <Upload size={21} />
        </span>
        <div className="min-w-0 flex-1">
          <strong className="block">Scan a receipt</strong>
          <span className="text-xs text-muted">Take a photo or choose an image.</span>
        </div>
        <button
          type="button"
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-blue bg-transparent px-3 text-sm font-bold text-blue disabled:opacity-50"
          onClick={() => setCameraOpen(true)}
          disabled={disabled}
        >
          <Camera size={16} /> Camera
        </button>
      </div>
      <label className="flex cursor-pointer items-center justify-center rounded-xl bg-white px-4 py-3 text-sm font-bold text-blue">
        Choose image
        <input
          className="sr-only"
          type="file"
          accept="image/*"
          disabled={disabled}
          onChange={(event) => chooseFile(event.target.files?.[0])}
        />
      </label>
    </div>
  );
}
