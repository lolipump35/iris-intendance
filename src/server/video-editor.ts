export function videoEditorSource(): string {
  return `(() => {
    const root = document.querySelector("[data-arrival]");
    const slot = root?.querySelector("[data-video-public]");
    const actions = root?.querySelector("[data-arrival-actions]");
    if (!root || !slot || !actions || root.querySelector("[data-video-editor]")) return;

    const form = document.createElement("form");
    form.dataset.videoEditor = "";
    form.className = "mt-4 rounded-2xl bg-paper p-4 ring-1 ring-line";
    form.setAttribute("autocomplete", "off");
    form.innerHTML = [
      '<p class="text-xs font-medium tracking-[0.14em] text-brass uppercase">Édition de la vidéo</p>',
      '<label class="mt-3 block text-sm"><span class="font-medium">Playback ID Mux</span><input class="quote-field mt-1" name="playbackId" type="text" spellcheck="false" autocomplete="off" /></label>',
      '<label class="mt-3 block text-sm"><span class="font-medium">Miniature (URL d\\'image)</span><input class="quote-field mt-1" name="poster" type="url" spellcheck="false" autocomplete="off" placeholder="https://" /></label>',
      '<p class="mt-3 text-sm text-mute" data-video-edit-status role="status"></p>',
      '<div class="mt-3 flex flex-wrap gap-2"><button class="inline-flex cursor-pointer rounded-full bg-brass px-4 py-2 text-sm font-medium text-iris-deep hover:bg-brass-light" type="submit">Enregistrer</button><button class="inline-flex cursor-pointer rounded-full bg-paper px-4 py-2 text-sm ring-1 ring-line" type="button" data-cancel>Annuler</button></div>',
    ].join("");
    actions.insertAdjacentElement("afterend", form);

    const playback = form.querySelector("input[name=playbackId]");
    const poster = form.querySelector("input[name=poster]");
    const status = form.querySelector("[data-video-edit-status]");
    const read = () => ({
      playbackId: slot.getAttribute("data-playback-id") || "",
      poster: slot.getAttribute("data-poster") || "",
    });
    let saved = read();
    playback.value = saved.playbackId;
    poster.value = saved.poster;

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      status.textContent = "Enregistrement…";
      const response = await fetch("/api/media/accueil", {
        method: "PUT",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ playbackId: playback.value, poster: poster.value }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        status.textContent = body.message || "Enregistrement refusé.";
        return;
      }
      saved = { playbackId: body.playbackId || "", poster: body.poster || "" };
      playback.value = saved.playbackId;
      poster.value = saved.poster;
      globalThis.__irisApplyArrivalVideo?.(saved);
      status.textContent = body.persisted
        ? "Vidéo enregistrée."
        : "Vidéo appliquée pour cette session. Le fichier n'a pas pu être écrit.";
    });

    form.querySelector("[data-cancel]").addEventListener("click", () => {
      playback.value = saved.playbackId;
      poster.value = saved.poster;
      globalThis.__irisApplyArrivalVideo?.(saved);
      status.textContent = "Modifications annulées.";
    });
  })();`;
}
