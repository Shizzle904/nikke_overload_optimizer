/**
 * UI Modals, Clipboard Trigger, and Transient Toast Notifications.
 */
(function (global) {
  'use strict';

  const ns = (global.NIKKE_SP_MODULES = global.NIKKE_SP_MODULES || {});

  ns.createModals = function createModals(ctx) {
    function showToast(msg) {
      const toast = document.getElementById("toast-message");
      if (!toast) return;
      toast.innerText = msg;
      toast.style.display = "block";
      clearTimeout(toast._timer);
      toast._timer = setTimeout(() => {
        toast.style.display = "none";
      }, 2400);
    }

    function openImportModal() {
      const modal = document.getElementById("import-modal");
      if (modal) modal.style.display = "flex";
    }

    function closeImportModal() {
      const modal = document.getElementById("import-modal");
      if (modal) modal.style.display = "none";
    }

    function openAboutModal() {
      const modal = document.getElementById("about-modal");
      if (modal) modal.style.display = "flex";
    }

    function closeAboutModal() {
      const modal = document.getElementById("about-modal");
      if (modal) modal.style.display = "none";
    }

    async function readFromClipboardAndImport() {
      try {
        const text = await navigator.clipboard.readText();
        if (!text || !text.trim()) {
          showToast("剪贴板内容为空");
          return;
        }
        const input = document.getElementById("modal-json-input");
        if (input) input.value = text;
        ctx.actions.importFromModalJson();
      } catch (e) {
        showToast("剪贴板读取失败，请手动按 Ctrl+V 粘贴");
      }
    }

    return {
      showToast,
      openImportModal,
      closeImportModal,
      openAboutModal,
      closeAboutModal,
      readFromClipboardAndImport
    };
  };
})(typeof window !== "undefined" ? window : globalThis);
