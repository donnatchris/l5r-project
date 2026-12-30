"use client";

import { useEffect, useId, useRef } from "react";

type Leave = () => void;
const marker = "__l5rSheetDraft";

export function useDraftHistory(dirty: boolean, confirmLeave: (leave: Leave) => void) {
  const key = useId();
  const afterBack = useRef<Leave>(null);
  const confirm = useRef(confirmLeave);
  useEffect(() => {
    confirm.current = confirmLeave;
  }, [confirmLeave]);

  useEffect(() => {
    if (!dirty) return;
    const url = window.location.href;

    // One extra entry at the same URL gives Back a chance to show the draft dialog.
    function push() {
      window.history.pushState({ ...window.history.state, [marker]: key }, "", url);
    }
    function onBack() {
      const next = afterBack.current;
      if (next) {
        afterBack.current = null;
        queueMicrotask(next);
        return;
      }
      if (window.location.href !== url || window.history.state?.[marker] === key) return;
      push();
      confirm.current(() => window.history.back());
    }

    if (window.history.state?.[marker] !== key) push();
    window.addEventListener("popstate", onBack);
    return () => {
      window.removeEventListener("popstate", onBack);
      const next = afterBack.current;
      if (next) {
        // A save can rerender before the same-page traversal is delivered.
        const thenLeave = () => {
          afterBack.current = null;
          queueMicrotask(next);
        };
        window.addEventListener("popstate", thenLeave, { once: true });
      } else if (window.location.href === url && window.history.state?.[marker] === key) {
        window.history.back();
      }
    };
  }, [dirty, key]);

  return (leave?: Leave) => {
    if (window.history.state?.[marker] !== key) {
      leave?.();
      return;
    }
    afterBack.current = leave ?? (() => {});
    window.history.back();
  };
}
