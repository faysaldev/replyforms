/*!
 * ReplyForms embed loader.
 *   Inline: <div data-replyforms="SLUG"></div><script async src="https://APP/embed.js"></script>
 *   Popup:  <button data-replyforms-popup="SLUG">Open form</button>
 *   Panel:  <button data-replyforms-panel="SLUG" data-side="right">Open form</button>
 *   Tab:    <div data-replyforms-tab="SLUG" data-label="Feedback" data-side="right"></div>
 *   Page:   <div data-replyforms-page="SLUG"></div>
 * Query parameters of the host page (e.g. ?utm_source=x) are passed on, so hidden fields work.
 */
(function () {
  "use strict";
  var script = document.currentScript;
  if (!script || window.__replyformsEmbed) return;
  window.__replyformsEmbed = true;
  var origin = new URL(script.src).origin;
  var frames = []; // resized to their content
  var pages = []; // fill the window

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

  function leftSide(el) { return el.getAttribute("data-side") === "left"; }

  /** "popup" in the middle of the page, "left" or "right" as a panel along that edge. */
  function openOverlay(slug, title, kind) {
    var centered = kind !== "left" && kind !== "right";
    var overlay = document.createElement("div");
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", title || "Form");
    overlay.style.cssText = "position:fixed;inset:0;z-index:2147483647;background:rgba(0,0,0,.5);display:flex;" + (centered ? "align-items:center;justify-content:center;padding:16px" : "direction:ltr;justify-content:" + (kind === "left" ? "flex-start" : "flex-end"));
    var panel = document.createElement("div");
    panel.style.cssText = "position:relative;width:100%;overflow:auto;background:#fff;box-shadow:0 20px 60px rgba(0,0,0,.3);" + (centered ? "max-width:640px;max-height:90vh;border-radius:16px" : "max-width:480px;height:100%");
    if (!centered && panel.animate && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      panel.animate([{ transform: "translateX(" + (kind === "left" ? "-" : "") + "100%)" }, { transform: "none" }], { duration: 220, easing: "ease-out" });
    }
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
    var frame = frames.concat(pages).filter(function (f) { return f.contentWindow === event.source; })[0];
    if (!frame) return;
    if ((data.type === "replyforms:resize" || data.type === "formforge:resize") && typeof data.height === "number") {
      if (pages.indexOf(frame) < 0) frame.style.height = Math.max(120, Math.min(data.height, 20000)) + "px";
    } else if (data.type === "replyforms:submitted" || data.type === "formforge:submitted") {
      frame.dispatchEvent(new CustomEvent("formforge:submitted", { bubbles: true, detail: { slug: data.slug } }));
      frame.dispatchEvent(new CustomEvent("replyforms:submitted", { bubbles: true, detail: { slug: data.slug } }));
    }
  });

  /** Runs once per element, however often the page is scanned. */
  function once(selector, setUp) {
    document.querySelectorAll(selector).forEach(function (el) {
      if (el.getAttribute("data-replyforms-bound")) return;
      el.setAttribute("data-replyforms-bound", "1");
      setUp(el);
    });
  }

  /** A button fixed to the side of the window that opens the panel. */
  function mountTab(el) {
    var left = leftSide(el);
    var label = el.getAttribute("data-label") || "Feedback";
    var color = el.getAttribute("data-color") || "#18181b";
    var button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.style.cssText = "position:fixed;top:50%;z-index:2147483000;border:0;padding:12px 10px;font:600 14px/1.2 system-ui,sans-serif;color:#fff;cursor:pointer;writing-mode:vertical-rl;box-shadow:0 4px 16px rgba(0,0,0,.25);" +
      (left ? "left:0;border-radius:0 10px 10px 0;transform:translateY(-50%)" : "right:0;border-radius:10px 0 0 10px;transform:translateY(-50%)");
    button.style.backgroundColor = color;
    button.addEventListener("click", function () { openOverlay(el.getAttribute("data-replyforms-tab"), el.getAttribute("data-title") || label, left ? "left" : "right"); });
    el.appendChild(button);
  }

  /** Fills the window. The form scrolls inside its own frame, so it isn't resized. */
  function mountPage(el) {
    var iframe = document.createElement("iframe");
    iframe.src = frameUrl(el.getAttribute("data-replyforms-page"));
    iframe.title = el.getAttribute("data-title") || "Form";
    iframe.allow = "clipboard-write";
    iframe.style.cssText = "position:fixed;inset:0;width:100%;height:100%;border:0;z-index:2147483000;background:#fff";
    pages.push(iframe);
    el.appendChild(iframe);
  }

  function scan() {
    document.querySelectorAll("[data-replyforms], [data-formforge]").forEach(mountInline);
    once("[data-replyforms-popup], [data-formforge-popup]", function (el) {
      el.addEventListener("click", function (e) {
        e.preventDefault();
        openOverlay(el.getAttribute("data-replyforms-popup") || el.getAttribute("data-formforge-popup"), el.getAttribute("data-title"), "popup");
      });
    });
    once("[data-replyforms-panel]", function (el) {
      el.addEventListener("click", function (e) {
        e.preventDefault();
        openOverlay(el.getAttribute("data-replyforms-panel"), el.getAttribute("data-title"), leftSide(el) ? "left" : "right");
      });
    });
    once("[data-replyforms-tab]", mountTab);
    once("[data-replyforms-page]", mountPage);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", scan);
  else scan();
  // Already-published snippets keep their original API.
  window.FormForge = window.ReplyForms = { scan: scan, open: function (slug, title) { openOverlay(slug, title, "popup"); }, openPanel: function (slug, title, side) { openOverlay(slug, title, side === "left" ? "left" : "right"); } };
})();
