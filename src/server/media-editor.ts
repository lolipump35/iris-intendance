export function mediaEditorSource(): string {
  return `(() => {
    if (globalThis.__irisMediaEditor) {
      globalThis.__irisMediaEditor();
      return;
    }

    const modal = document.createElement("div");
    modal.className = "media-modal";
    modal.hidden = true;
    modal.innerHTML = [
      '<div class="media-dialog" role="dialog" aria-modal="true" aria-labelledby="media-dialog-title">',
      '<div class="flex items-start justify-between gap-3">',
      '<h2 id="media-dialog-title" class="font-serif text-2xl">Modifier le média</h2>',
      '<button class="media-menu media-menu-solid" type="button" data-close aria-label="Fermer">×</button>',
      "</div>",
      '<form class="mt-4 space-y-3" autocomplete="off">',
      '<div data-video-fields>',
      '<label class="block text-sm"><span class="font-medium">Playback ID Mux</span><input class="quote-field mt-1" name="playbackId" type="text" spellcheck="false" /></label>',
      '<label class="block text-sm"><span class="font-medium">Miniature</span><input class="quote-field mt-1" name="poster" type="url" placeholder="https://" /></label>',
      '<label class="block text-sm"><span class="font-medium">Ou envoyer une miniature</span><input class="mt-1 block w-full text-sm" name="posterFile" type="file" accept="image/jpeg,image/png,image/webp" /></label>',
      "</div>",
      '<div data-image-fields>',
      '<label class="block text-sm"><span class="font-medium">Image</span><input class="quote-field mt-1" name="src" type="url" placeholder="https://" /></label>',
      '<label class="block text-sm"><span class="font-medium">Ou envoyer un fichier</span><input class="mt-1 block w-full text-sm" name="imageFile" type="file" accept="image/jpeg,image/png,image/webp" /></label>',
      '<label class="block text-sm"><span class="font-medium">Texte alternatif</span><input class="quote-field mt-1" name="alt" type="text" maxlength="180" /></label>',
      '<div class="media-crop" data-crop><img alt="" /></div>',
      '<label class="block text-sm"><span class="font-medium">Zoom</span><input class="mt-2 w-full" name="scale" type="range" min="1" max="3" step="0.05" value="1" /></label>',
      "</div>",
      '<p class="text-sm text-mute" data-status role="status"></p>',
      '<div class="flex flex-wrap gap-2"><button class="inline-flex cursor-pointer rounded-full bg-brass px-4 py-2 text-sm font-medium text-iris-deep" type="submit">Enregistrer</button><button class="inline-flex cursor-pointer rounded-full bg-paper px-4 py-2 text-sm ring-1 ring-line" type="button" data-close>Fermer</button></div>',
      "</form></div>",
    ].join("");
    document.body.append(modal);

    const form = modal.querySelector("form");
    const status = modal.querySelector("[data-status]");
    const crop = modal.querySelector("[data-crop]");
    const cropImage = crop.querySelector("img");
    let slot = null;
    let cropX = 50;
    let cropY = 50;

    function field(name) {
      return form.elements.namedItem(name);
    }

    function paintCrop() {
      const src = field("src").value.trim();
      cropImage.hidden = !src;
      cropImage.src = src;
      cropImage.style.objectPosition = cropX + "% " + cropY + "%";
      cropImage.style.transform = "scale(" + field("scale").value + ")";
      cropImage.style.transformOrigin = cropX + "% " + cropY + "%";
    }

    function paintSlot(target) {
      const frame = target.querySelector("[data-image-frame]");
      if (!frame) return;
      const src = target.dataset.src || "";
      let image = frame.querySelector("img");
      if (!src) {
        image?.remove();
        return;
      }
      frame.querySelector("[data-image-placeholder]")?.remove();
      if (!image) {
        image = document.createElement("img");
        image.className = "h-full w-full object-cover";
        frame.prepend(image);
      }
      image.alt = target.dataset.alt || "";
      image.src = src;
      image.style.objectPosition = (target.dataset.x || "50") + "% " + (target.dataset.y || "50") + "%";
      image.style.transform = "scale(" + (target.dataset.scale || "1") + ")";
      image.style.transformOrigin = image.style.objectPosition;
    }

    function open(next) {
      slot = next;
      const video = next.dataset.media === "video";
      modal.querySelector("[data-video-fields]").hidden = !video;
      modal.querySelector("[data-image-fields]").hidden = video;
      modal.querySelector("#media-dialog-title").textContent = video ? "Modifier la vidéo" : "Modifier l'image";
      const source = video ? next.querySelector("[data-video-public]") || next : next;
      field("playbackId").value = source.dataset.playbackId || "";
      field("poster").value = source.dataset.poster || "";
      field("src").value = next.dataset.src || "";
      field("alt").value = next.dataset.alt || "";
      cropX = Number(next.dataset.x || 50);
      cropY = Number(next.dataset.y || 50);
      field("scale").value = next.dataset.scale || "1";
      status.textContent = "";
      paintCrop();
      modal.hidden = false;
    }

    function close() {
      modal.hidden = true;
      slot = null;
    }

    async function upload(file) {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(new Error("lecture"));
        reader.readAsDataURL(file);
      });
      const response = await fetch("/api/media/upload", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ dataUrl }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok || !body.url) throw new Error(body.message || "Envoi impossible.");
      return body.url;
    }

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!slot) return;
      status.textContent = "Enregistrement…";
      try {
        if (slot.dataset.media === "video") {
          const posterFile = field("posterFile").files?.[0];
          if (posterFile) field("poster").value = await upload(posterFile);
          const response = await fetch("/api/media/accueil", {
            method: "PUT",
            credentials: "same-origin",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ playbackId: field("playbackId").value, poster: field("poster").value }),
          });
          const body = await response.json().catch(() => ({}));
          if (!response.ok) throw new Error(body.message || "Enregistrement refusé.");
          await globalThis.__irisApplyArrivalVideo?.({ playbackId: body.playbackId || "", poster: body.poster || "" });
        } else {
          const imageFile = field("imageFile").files?.[0];
          if (imageFile) field("src").value = await upload(imageFile);
          const response = await fetch("/api/media/images", {
            method: "PUT",
            credentials: "same-origin",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              id: slot.dataset.imageId,
              src: field("src").value,
              alt: field("alt").value,
              x: cropX,
              y: cropY,
              scale: Number(field("scale").value),
            }),
          });
          const body = await response.json().catch(() => ({}));
          if (!response.ok) throw new Error(body.message || "Enregistrement refusé.");
          slot.dataset.src = body.src || "";
          slot.dataset.alt = body.alt || "";
          slot.dataset.x = String(body.x ?? 50);
          slot.dataset.y = String(body.y ?? 50);
          slot.dataset.scale = String(body.scale ?? 1);
          paintSlot(slot);
        }
        status.textContent = "Enregistré.";
      } catch (error) {
        status.textContent = error instanceof Error ? error.message : "Enregistrement refusé.";
      }
    });

    field("src").addEventListener("input", paintCrop);
    field("scale").addEventListener("input", paintCrop);
    crop.addEventListener("pointerdown", (event) => {
      crop.setPointerCapture(event.pointerId);
      const move = (point) => {
        const rect = crop.getBoundingClientRect();
        cropX = Math.round(Math.min(100, Math.max(0, ((point.clientX - rect.left) / rect.width) * 100)));
        cropY = Math.round(Math.min(100, Math.max(0, ((point.clientY - rect.top) / rect.height) * 100)));
        paintCrop();
      };
      move(event);
      const onMove = (point) => move(point);
      crop.addEventListener("pointermove", onMove);
      const end = () => crop.removeEventListener("pointermove", onMove);
      crop.addEventListener("pointerup", end, { once: true });
    });

    modal.addEventListener("click", (event) => {
      if (event.target === modal) close();
    });
    modal.querySelectorAll("[data-close]").forEach((button) => button.addEventListener("click", close));
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !modal.hidden) close();
    });

    function attach() {
      if (!modal.isConnected) document.body.append(modal);
      document.querySelectorAll("[data-media]").forEach((target) => {
        if (target.querySelector(":scope > .media-menu")) return;
        const button = document.createElement("button");
        button.type = "button";
        button.className = "media-menu";
        button.textContent = "⋯";
        button.setAttribute("aria-label", target.dataset.media === "video" ? "Modifier la vidéo" : "Modifier l'image");
        button.addEventListener("click", (event) => {
          event.preventDefault();
          event.stopPropagation();
          open(target);
        });
        target.append(button);
      });
    }

    globalThis.__irisMediaEditor = attach;
    attach();
    document.addEventListener("astro:page-load", attach);
  })();`;
}
