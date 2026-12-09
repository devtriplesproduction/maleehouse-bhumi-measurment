"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Loader2,
  RotateCcw,
  ShieldAlert,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import type { UpdaterStatusPayload } from "@/types/electron-updater";

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return "0 MB";
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatError(raw?: string): string {
  if (!raw) return "Unable to download update. Please check your connection.";
  if (
    raw.includes("ERR_INTERNET_DISCONNECTED") ||
    raw.includes("ERR_CONNECTION_RESET") ||
    raw.includes("ENOTFOUND") ||
    raw.includes("ETIMEDOUT")
  ) {
    return "Could not connect to GitHub. Please check your internet connection and retry.";
  }
  const firstLine = raw.split(/\r?\n/)[0] ?? raw;
  return firstLine.length > 160 ? `${firstLine.slice(0, 160)}...` : firstLine;
}

export function CompulsoryUpdateDialog() {
  const [mounted, setMounted] = React.useState(false);
  const [currentVersion, setCurrentVersion] = React.useState("");
  const [updaterState, setUpdaterState] = React.useState<UpdaterStatusPayload>({
    status: "idle",
  });
  const [hadUpdatePrompt, setHadUpdatePrompt] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
    const bridge = window.electronUpdater;
    if (!bridge?.isDesktopApp) return;

    bridge.getAppVersion().then(setCurrentVersion).catch(() => {});
    bridge.getStatus().then((s) => {
      if (s && s.status) setUpdaterState(s);
    }).catch(() => {});

    const unsubscribe = bridge.onStatus((payload) => {
      setUpdaterState(payload);
    });

    bridge.checkForUpdates().catch(() => {});
    return unsubscribe;
  }, []);

  React.useEffect(() => {
    if (
      updaterState.status === "available" ||
      updaterState.status === "downloading" ||
      updaterState.status === "downloaded"
    ) {
      setHadUpdatePrompt(true);
    }
  }, [updaterState.status]);

  const isOpen =
    mounted &&
    (updaterState.status === "available" ||
      updaterState.status === "downloading" ||
      updaterState.status === "downloaded" ||
      (hadUpdatePrompt && updaterState.status === "error"));

  React.useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const blockEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("keydown", blockEscape, true);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", blockEscape, true);
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const progress = Math.min(100, Math.max(0, updaterState.progress ?? 0));

  const handleDownload = async () => {
    const bridge = window.electronUpdater;
    if (!bridge) return;
    setUpdaterState((prev) => ({
      ...prev,
      status: "downloading",
      progress: 0,
      error: undefined,
    }));
    const res = await bridge.downloadUpdate();
    if (res && !res.ok && res.error) {
      setUpdaterState((prev) => ({
        ...prev,
        status: "error",
        error: res.error,
      }));
    }
  };

  const handleInstall = async () => {
    const bridge = window.electronUpdater;
    if (!bridge) return;
    await bridge.installUpdate();
  };

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" />
      <div
        role="dialog"
        aria-modal="true"
        className="glass-card relative z-[9999] w-full max-w-md rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-950 p-6 shadow-2xl"
      >
        <div className="flex flex-col items-center space-y-4 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
            {updaterState.status === "downloaded" ? (
              <CheckCircle2 className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
            ) : updaterState.status === "error" ? (
              <AlertCircle className="h-6 w-6 text-rose-600 dark:text-rose-400" />
            ) : (
              <ShieldAlert className="h-6 w-6" />
            )}
          </div>

          <div className="space-y-1.5">
            <h2 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white">
              {updaterState.status === "downloaded"
                ? "Update Ready to Install"
                : "Software Update Available"}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {updaterState.status === "downloaded"
                ? `Version v${updaterState.version ?? ""} has finished downloading. Restart now to apply the update.`
                : `A new version${updaterState.version ? ` (v${updaterState.version})` : ""} is available${currentVersion ? ` (current: v${currentVersion})` : ""}. Please update the software to continue using MaleeHouse.`}
            </p>
          </div>

          {updaterState.status === "downloading" && (
            <div className="w-full space-y-2 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 p-3.5 text-left">
              <div className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-200">
                <span className="flex items-center gap-1.5">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600 dark:text-indigo-400" />
                  Downloading update...
                </span>
                <span>
                  {progress}%
                  {updaterState.total
                    ? ` (${formatBytes(updaterState.transferred)} / ${formatBytes(updaterState.total)})`
                    : ""}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                <div
                  className="h-full bg-indigo-600 transition-all duration-200"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {updaterState.status === "error" && (
            <div className="flex w-full items-start gap-2 rounded-lg border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 px-3.5 py-2.5 text-left text-xs text-rose-600 dark:text-rose-400">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span className="min-w-0 break-words">
                {formatError(updaterState.error)}
              </span>
            </div>
          )}

          <div className="flex w-full justify-center pt-1">
            {(updaterState.status === "available" ||
              updaterState.status === "error") && (
              <Button
                type="button"
                className="w-full gap-2"
                onClick={() => void handleDownload()}
              >
                <Download className="h-4 w-4" />
                {updaterState.status === "error" ? "Retry Update" : "Update Software"}
              </Button>
            )}

            {updaterState.status === "downloading" && (
              <Button type="button" className="w-full gap-2" disabled>
                <Loader2 className="h-4 w-4 animate-spin" />
                Downloading Update ({progress}%)...
              </Button>
            )}

            {updaterState.status === "downloaded" && (
              <Button
                type="button"
                className="w-full gap-2"
                onClick={() => void handleInstall()}
              >
                <RotateCcw className="h-4 w-4" />
                Restart &amp; Install Update
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
