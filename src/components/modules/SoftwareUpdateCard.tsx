"use client";

import * as React from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Loader2,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { UpdaterStatusPayload } from "@/types/electron-updater";

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return "0 MB";
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatUpdaterError(raw?: string): string {
  if (!raw) return "Unable to check for updates.";
  if (raw.includes("404") || raw.includes("No published versions")) {
    return "No update release found on GitHub yet. Publish a release first, or try again later.";
  }
  if (
    raw.includes("ERR_INTERNET_DISCONNECTED") ||
    raw.includes("ENOTFOUND") ||
    raw.includes("ETIMEDOUT")
  ) {
    return "Could not connect to GitHub. Please check your internet connection.";
  }
  const firstLine = raw.split(/\r?\n/)[0] ?? raw;
  return firstLine.length > 180 ? `${firstLine.slice(0, 180)}...` : firstLine;
}

export function SoftwareUpdateCard() {
  const [isDesktop, setIsDesktop] = React.useState(false);
  const [currentVersion, setCurrentVersion] = React.useState<string>("");
  const [updaterState, setUpdaterState] = React.useState<UpdaterStatusPayload>({
    status: "idle",
  });

  React.useEffect(() => {
    const bridge = window.electronUpdater;
    if (!bridge?.isDesktopApp) {
      setIsDesktop(false);
      return;
    }

    setIsDesktop(true);
    bridge.getAppVersion().then(setCurrentVersion).catch(() => {});
    bridge.getStatus().then((s) => {
      if (s && s.status) setUpdaterState(s);
    }).catch(() => {});

    const unsubscribe = bridge.onStatus((payload) => {
      setUpdaterState(payload);
      if (payload.status === "not-available") {
        toast.success("Software is up to date.");
      } else if (payload.status === "downloaded") {
        toast.success(`Update v${payload.version ?? ""} downloaded. Ready to install.`);
      } else if (payload.status === "error" && payload.error) {
        toast.error("Update check failed", {
          description: formatUpdaterError(payload.error),
        });
      }
    });

    return unsubscribe;
  }, []);

  const handleCheck = async () => {
    const bridge = window.electronUpdater;
    if (!bridge) return;
    setUpdaterState({ status: "checking" });
    await bridge.checkForUpdates();
  };

  const handleDownload = async () => {
    const bridge = window.electronUpdater;
    if (!bridge) return;
    setUpdaterState((prev) => ({
      ...prev,
      status: "downloading",
      progress: 0,
    }));
    await bridge.downloadUpdate();
  };

  const handleInstall = async () => {
    const bridge = window.electronUpdater;
    if (!bridge) return;
    await bridge.installUpdate();
  };

  const progress = Math.min(100, Math.max(0, updaterState.progress ?? 0));

  return (
    <Card className="border-slate-200 dark:border-white/10">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base font-semibold">
            <Download className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            Software Updates
          </CardTitle>
          {isDesktop && currentVersion ? (
            <Badge variant="secondary" className="text-xs">
              Current Version: v{currentVersion}
            </Badge>
          ) : (
            <Badge variant="outline" className="text-xs">
              Web / Dev Mode
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Keep MaleeHouse up to date with the latest improvements and fixes. All your local
          database records, tables, and uploaded files are stored separately and preserved during updates.
        </p>

        {!isDesktop ? (
          <div className="rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 px-3.5 py-2.5 text-xs text-slate-500 dark:text-slate-400">
            One-click software updates are active in the installed Windows Desktop (.exe) application.
          </div>
        ) : (
          <div className="space-y-3">
            {updaterState.status === "available" && (
              <div className="flex flex-col gap-3 rounded-lg border border-indigo-200 dark:border-indigo-500/30 bg-indigo-50/60 dark:bg-indigo-500/10 p-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-0.5">
                  <p className="text-sm font-medium text-slate-900 dark:text-white">
                    New update available: v{updaterState.version}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Click &ldquo;Update Software&rdquo; to download the latest version.
                  </p>
                </div>
                <Button type="button" size="sm" className="gap-2" onClick={() => void handleDownload()}>
                  <Download className="h-4 w-4" />
                  Update Software
                </Button>
              </div>
            )}

            {updaterState.status === "downloading" && (
              <div className="space-y-2 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 p-3.5">
                <div className="flex items-center justify-between text-xs font-medium">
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

            {updaterState.status === "downloaded" && (
              <div className="flex flex-col gap-3 rounded-lg border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/60 dark:bg-emerald-500/10 p-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2 text-sm font-medium text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  Update v{updaterState.version} downloaded and ready to install.
                </div>
                <Button type="button" size="sm" className="gap-2" onClick={() => void handleInstall()}>
                  <RotateCcw className="h-4 w-4" />
                  Restart &amp; Install Update
                </Button>
              </div>
            )}

            {updaterState.status === "error" && (
              <div className="flex items-start gap-2 rounded-lg border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-600 dark:text-rose-400">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span className="min-w-0 break-words">
                  {formatUpdaterError(updaterState.error)}
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-2"
                onClick={() => void handleCheck()}
                disabled={
                  updaterState.status === "checking" ||
                  updaterState.status === "downloading"
                }
              >
                {updaterState.status === "checking" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4" />
                )}
                {updaterState.status === "checking"
                  ? "Checking..."
                  : "Check for Updates"}
              </Button>
              {updaterState.status === "not-available" && (
                <span className="flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  You are on the latest version.
                </span>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
