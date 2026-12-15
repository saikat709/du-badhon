"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import { AlertCircle, CheckCircle2, HelpCircle, X } from "lucide-react";

type DialogKind = "alert" | "confirm" | "prompt";

interface DialogState {
  kind: DialogKind;
  title: string;
  message: string;
  placeholder?: string;
  resolve: (value: boolean | string | null) => void;
}

interface DialogContextValue {
  showAlert: (message: string, title?: string) => Promise<void>;
  showConfirm: (message: string, title?: string) => Promise<boolean>;
  showPrompt: (message: string, placeholder?: string, title?: string) => Promise<string | null>;
}

const DialogContext = createContext<DialogContextValue | undefined>(undefined);

export function DialogProvider({ children }: { children: React.ReactNode }) {
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [inputValue, setInputValue] = useState("");

  const showAlert = useCallback((message: string, title = "Notice") => {
    return new Promise<void>((resolve) => {
      setDialog({
        kind: "alert",
        title,
        message,
        resolve: () => resolve(),
      });
    });
  }, []);

  const showConfirm = useCallback((message: string, title = "Please Confirm") => {
    return new Promise<boolean>((resolve) => {
      setDialog({
        kind: "confirm",
        title,
        message,
        resolve: (val) => resolve(Boolean(val)),
      });
    });
  }, []);

  const showPrompt = useCallback(
    (message: string, placeholder = "", title = "Input Required") => {
      setInputValue("");
      return new Promise<string | null>((resolve) => {
        setDialog({
          kind: "prompt",
          title,
          message,
          placeholder,
          resolve: (val) => resolve(typeof val === "string" ? val : null),
        });
      });
    },
    [],
  );

  const handleClose = (result: boolean | string | null) => {
    if (!dialog) return;
    dialog.resolve(result);
    setDialog(null);
    setInputValue("");
  };

  return (
    <DialogContext.Provider value={{ showAlert, showConfirm, showPrompt }}>
      {children}

      {dialog && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
          onClick={() => handleClose(dialog.kind === "confirm" ? false : null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-stroke bg-white p-5 shadow-2xl dark:border-dark-3 dark:bg-dark-2 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {dialog.kind === "alert" ? (
                  <span className="size-9 rounded-xl bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400 flex items-center justify-center shrink-0">
                    <AlertCircle className="size-5" />
                  </span>
                ) : (
                  <span className="size-9 rounded-xl bg-amber-100 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400 flex items-center justify-center shrink-0">
                    <HelpCircle className="size-5" />
                  </span>
                )}
                <h3 className="text-sm font-black text-dark dark:text-white">
                  {dialog.title}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => handleClose(dialog.kind === "confirm" ? false : null)}
                className="rounded-lg p-1 text-dark-5 hover:bg-gray-1 dark:hover:bg-dark-3 transition"
                aria-label="Close dialog"
              >
                <X className="size-4" />
              </button>
            </div>

            <p className="text-xs leading-relaxed text-dark-5 dark:text-dark-6">
              {dialog.message}
            </p>

            {dialog.kind === "prompt" && (
              <input
                type="text"
                autoFocus
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder={dialog.placeholder}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleClose(inputValue);
                }}
                className="w-full rounded-xl border border-stroke bg-gray-1 px-3.5 py-2.5 text-xs text-dark outline-none focus:border-rose-500 dark:border-dark-3 dark:bg-dark-3 dark:text-white"
              />
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              {dialog.kind !== "alert" && (
                <button
                  type="button"
                  onClick={() => handleClose(dialog.kind === "confirm" ? false : null)}
                  className="rounded-xl border border-stroke px-4 py-2 text-xs font-bold text-dark hover:bg-gray-1 dark:border-dark-3 dark:text-white dark:hover:bg-dark-3 transition cursor-pointer"
                >
                  Cancel
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  if (dialog.kind === "prompt") handleClose(inputValue);
                  else handleClose(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 px-4 py-2 text-xs font-bold text-white shadow-sm transition active:scale-95 cursor-pointer"
              >
                <CheckCircle2 className="size-3.5" />
                <span>{dialog.kind === "confirm" ? "Confirm" : "OK"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </DialogContext.Provider>
  );
}

export function useDialog() {
  const ctx = useContext(DialogContext);
  if (!ctx) {
    throw new Error("useDialog must be used within a DialogProvider");
  }
  return ctx;
}
