export type UpdaterStatusState =
  | "idle"
  | "checking"
  | "available"
  | "not-available"
  | "downloading"
  | "downloaded"
  | "error";

export interface UpdaterStatusPayload {
  status: UpdaterStatusState;
  version?: string;
  releaseDate?: string;
  progress?: number;
  bytesPerSecond?: number;
  transferred?: number;
  total?: number;
  error?: string;
}

export interface ElectronUpdaterBridge {
  isDesktopApp: boolean;
  getAppVersion: () => Promise<string>;
  getStatus: () => Promise<UpdaterStatusPayload>;
  checkForUpdates: () => Promise<{ ok: boolean; version?: string; error?: string }>;
  downloadUpdate: () => Promise<{ ok: boolean; error?: string }>;
  installUpdate: () => Promise<void>;
  onStatus: (callback: (payload: UpdaterStatusPayload) => void) => () => void;
}

declare global {
  interface Window {
    electronUpdater?: ElectronUpdaterBridge;
  }
}
