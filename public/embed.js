/*!
 * ReplyForms embed loader.
 *   Inline: <div data-replyforms="SLUG"></div><script async src="https://APP/embed.js"></script>
 *   Popup:  <button data-replyforms-popup="SLUG">Open form</button>
 * Query parameters of the host page (e.g. ?utm_source=x) are passed on, so hidden fields work.
 */
(function () {
  "use strict";
  var script = document.currentScript;
  if (!script || window.__replyformsEmbed) return;
  window.__replyformsEmbed = true;
  var origin = new URL(script.src).origin;
  var frames = [];

  function frameUrl(slug) {
    return origin + "/embed/" + encodeURIComponent(slug) + window.location.search;
  }

  function createFrame(slug, title) {
    var iframe = document.createElement("iframe");
    iframe.src = frameUrl(slug);
    iframe.title = title || "Form";
    iframe.loading = "lazy";
    iframe.allow = "clipboard-write";
    iframe.style.cssText = "width:100%;border:0;min-height:320px;display:block;background:transparent;transition:height .15s ease";
    frames.push(iframe);
    return iframe;
  }

  function mountInline(el) {
    if (el.getAttribute("data-replyforms-mounted")) return;
    el.setAttribute("data-replyforms-mounted", "1");
    el.appendChild(createFrame(el.getAttribute("data-replyforms") || el.getAttribute("data-formforge"), el.getAttribute("data-title")));
  }

  function openPopup(slug, title) {
    var overlay = document.createElement("div");
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", title || "Form");
    overlay.style.cssText = "position:fixed;inset:0;z-index:2147483647;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:16px";
    var panel = document.createElement("div");
    panel.style.cssText = "position:relative;width:100%;max-width:640px;max-height:90vh;overflow:auto;background:#fff;border-radius:16px;box-shadow:0 20px 60px rgba(0,0,0,.3)";
    var close = document.createElement("button");
    close.type = "button";
    close.setAttribute("aria-label", "Close form");
    close.textContent = "×";
    close.style.cssText = "position:absolute;top:8px;right:12px;z-index:1;border:0;background:none;font-size:28px;line-height:1;cursor:pointer;color:#555";
    var iframe = createFrame(slug, title);
    iframe.loading = "eager";
    panel.appendChild(close);
    panel.appendChild(iframe);
    overlay.appendChild(panel);
    var previouslyFocused = document.activeElement;
    function dismiss() {
      overlay.remove();
      document.removeEventListener("keydown", onKey);
      frames = frames.filter(function (f) { return f !== iframe; });
      if (previouslyFocused && previouslyFocused.focus) previouslyFocused.focus();
    }
    function onKey(e) { if (e.key === "Escape") dismiss(); }
    close.addEventListener("click", dismiss);
    overlay.addEventListener("click", function (e) { if (e.target === overlay) dismiss(); });
    document.addEventListener("keydown", onKey);
    document.body.appendChild(overlay);
    close.focus();
  }

  // Only trust messages from our own origin and match them to the iframe that sent them.
  window.addEventListener("message", function (event) {
    if (event.origin !== origin || !event.data || typeof event.data !== "object") return;
    var data = event.data;
    for (var i = 0; i < frames.length; i++) {
      if (frames[i].contentWindow !== event.source) continue;
      if ((data.type === "replyforms:resize" || data.type === "formforge:resize") && typeof data.height === "number") {
        frames[i].style.height = Math.max(120, Math.min(data.height, 20000)) + "px";
      } else if (data.type === "replyforms:submitted" || data.type === "formforge:submitted") {
        frames[i].dispatchEvent(new CustomEvent("formforge:submitted", { bubbles: true, detail: { slug: data.slug } }));
        frames[i].dispatchEvent(new CustomEvent("replyforms:submitted", { bubbles: true, detail: { slug: data.slug } }));
      }
    }
  });

  function scan() {
    document.querySelectorAll("[data-replyforms], [data-formforge]").forEach(mountInline);
    document.querySelectorAll("[data-replyforms-popup], [data-formforge-popup]").forEach(function (el) {
      if (el.getAttribute("data-replyforms-bound")) return;
      el.setAttribute("data-replyforms-bound", "1");
      el.addEventListener("click", function (e) {
        e.preventDefault();
        openPopup(el.getAttribute("data-replyforms-popup") || el.getAttribute("data-formforge-popup"), el.getAttribute("data-title"));
      });
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", scan);
  else scan();
  // Already-published snippets keep their original API.
  window.FormForge = window.ReplyForms = { scan: scan, open: openPopup };
})();
