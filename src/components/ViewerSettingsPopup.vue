<template>
  <Teleport to="body">
    <div class="fixed inset-0 z-50 flex justify-end">
      <div
        class="animate-fade-in absolute inset-0 bg-black/60 backdrop-blur-sm"
        @click="cancel"
      ></div>

      <aside
        ref="drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        class="animate-slide-in relative flex h-full w-full max-w-md flex-col border-l border-white/10 bg-[#0b0f15] shadow-2xl"
      >
        <header class="flex items-start justify-between gap-4 border-b border-white/[0.06] px-5 py-4">
          <div>
            <p class="text-[10px] font-semibold uppercase tracking-[0.2em] text-cyan-300/70">
              Session setup
            </p>
            <h2 id="settings-title" class="mt-1 text-lg font-semibold">Viewer settings</h2>
          </div>
          <button
            ref="closeBtn"
            class="btn btn-ghost btn-icon"
            aria-label="Close settings"
            @click="cancel"
          >
            <app-icon name="x" />
          </button>
        </header>

        <div class="flex-1 space-y-6 overflow-y-auto px-5 py-5">
          <section>
            <div class="mb-2 flex items-baseline justify-between">
              <h3 class="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">
                <span class="mr-2 font-mono text-cyan-300/70">01</span> Lens
              </h3>
            </div>
            <div class="space-y-2" role="radiogroup" aria-label="Lens type">
              <label
                v-for="option in lensOptions"
                :key="option.value"
                class="flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition-colors duration-150 focus-within:ring-2 focus-within:ring-cyan-400/60"
                :class="
                  lensType === option.value
                    ? 'border-cyan-400/50 bg-cyan-400/[0.07]'
                    : 'border-white/[0.08] hover:border-white/[0.18] hover:bg-white/[0.02]'
                "
              >
                <input v-model="lensType" type="radio" :value="option.value" class="sr-only" />
                <span
                  class="grid h-9 w-9 shrink-0 place-items-center rounded-lg"
                  :class="
                    lensType === option.value
                      ? 'bg-cyan-400/15 text-cyan-300'
                      : 'bg-white/[0.04] text-slate-400'
                  "
                >
                  <app-icon :name="option.icon" :size="18" />
                </span>
                <span class="min-w-0">
                  <span class="block text-sm font-medium">{{ option.label }}</span>
                  <span class="block text-[11px] text-slate-500">{{ option.hint }}</span>
                </span>
                <app-icon
                  v-if="lensType === option.value"
                  name="check"
                  :size="16"
                  class="ml-auto shrink-0 text-cyan-300"
                />
              </label>
            </div>
          </section>

          <section>
            <h3 class="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">
              <span class="mr-2 font-mono text-cyan-300/70">02</span> Media type
            </h3>
            <div class="grid grid-cols-3 gap-2" role="group" aria-label="Media type">
              <button
                v-for="option in mediaTypeOptions"
                :key="option.value"
                type="button"
                class="seg flex flex-col items-center gap-1.5 py-2.5"
                :class="{ 'seg-active': mediaType === option.value }"
                :aria-pressed="mediaType === option.value"
                @click="mediaType = option.value"
              >
                <app-icon :name="option.icon" :size="17" />
                {{ option.label }}
              </button>
            </div>
          </section>

          <section>
            <h3 class="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">
              <span class="mr-2 font-mono text-cyan-300/70">03</span> Source
            </h3>

            <label class="block">
              <span class="mb-1.5 block text-[11px] text-slate-500">Remote URL</span>
              <input
                :value="fileName ? '' : mediaSource"
                type="text"
                class="field"
                placeholder="https://example.com/panorama.jpg"
                spellcheck="false"
                @input="mediaSource = $event.target.value.trim()"
              />
            </label>

            <div
              class="mt-3 cursor-pointer rounded-xl border border-dashed border-white/10 p-4 text-center transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-cyan-400/60"
              :class="
                dragging
                  ? 'border-cyan-400/60 bg-cyan-400/[0.06]'
                  : 'hover:border-white/25 hover:bg-white/[0.02]'
              "
              role="button"
              tabindex="0"
              aria-label="Choose a media file"
              @click="pickFile"
              @keydown.enter.prevent="pickFile"
              @keydown.space.prevent="pickFile"
              @dragover.prevent="dragging = true"
              @dragleave.prevent="dragging = false"
              @drop.prevent="onDrop"
            >
              <div class="flex items-center justify-center gap-2 text-xs text-slate-400">
                <app-icon name="upload" :size="16" />
                Drop a file or <span class="text-cyan-300 underline underline-offset-2">browse</span>
              </div>
              <p class="mt-1 text-[10px] text-slate-600">Images and videos are processed locally</p>
            </div>

            <input
              ref="fileInput"
              type="file"
              accept="image/*,video/*"
              class="hidden"
              @change="onFileChange"
            />

            <div
              v-if="fileName"
              class="mt-3 flex items-center gap-2 rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2"
            >
              <app-icon name="check" :size="15" class="shrink-0 text-cyan-300" />
              <span class="min-w-0 flex-1 truncate text-xs text-slate-300" :title="fileName">
                {{ fileName }}
              </span>
              <button
                type="button"
                class="shrink-0 text-slate-500 transition-colors hover:text-slate-200"
                aria-label="Remove file"
                @click="removeFile"
              >
                <app-icon name="trash" :size="15" />
              </button>
            </div>

            <p
              v-if="error"
              role="alert"
              class="mt-3 rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs text-red-300"
            >
              {{ error }}
            </p>

            <p class="mt-3 text-[10px] leading-4 text-slate-600">
              Remote images, videos and HLS streams are uploaded to the GPU as textures,
              so they must allow CORS. Local files work without extra configuration.
            </p>
          </section>
        </div>

        <footer class="border-t border-white/[0.06] px-5 py-4">
          <div class="flex gap-3">
            <button type="button" class="btn btn-ghost flex-1" @click="cancel">Cancel</button>
            <button type="button" class="btn btn-primary flex-1" @click="submit">
              Start viewer
            </button>
          </div>
        </footer>
      </aside>
    </div>
  </Teleport>
</template>

<script>
import AppIcon from "@/components/AppIcon.vue";

export default {
  name: "ViewerSettingsPopup",
  components: { AppIcon },
  props: {
    initialFile: { type: Object, default: null },
    initialLensType: { type: String, default: "dualfisheye" },
    initialMediaType: { type: String, default: "image" },
    initialUrl: { type: String, default: "" },
  },
  emits: ["confirm", "cancel"],
  data() {
    return {
      lensType: this.initialLensType || "dualfisheye",
      mediaType: this.initialMediaType || "image",
      mediaSource: this.initialUrl || "",
      fileName: "",
      objectUrl: "",
      dragging: false,
      error: "",
      lensOptions: [
        {
          value: "equirectangular",
          label: "Equirectangular",
          hint: "2:1 360° panorama",
          icon: "grid",
        },
        {
          value: "fisheye",
          label: "Fisheye",
          hint: "One lens disk",
          icon: "lens",
        },
        {
          value: "dualfisheye",
          label: "Dual fisheye",
          hint: "Front + back lens disks",
          icon: "image",
        },
      ],
      mediaTypeOptions: [
        { value: "image", label: "Image", icon: "image" },
        { value: "video", label: "Video", icon: "video" },
        { value: "live", label: "Live", icon: "live" },
      ],
    };
  },
  watch: {
    mediaSource(value) {
      if (this.objectUrl && value !== this.objectUrl) {
        this.fileName = "";
      }
    },
  },
  mounted() {
    document.addEventListener("keydown", this.onKeydown);
    if (this.initialFile) this.setFile(this.initialFile);
    this.$nextTick(() => this.$refs.closeBtn?.focus());
  },
  beforeUnmount() {
    document.removeEventListener("keydown", this.onKeydown);
    this.revokeUrl();
  },
  methods: {
    pickFile() {
      this.$refs.fileInput?.click();
    },
    onFileChange(event) {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (file) this.setFile(file);
    },
    onDrop(event) {
      this.dragging = false;
      const file = event.dataTransfer?.files?.[0];
      if (file) this.setFile(file);
    },
    setFile(file) {
      if (!file.type.startsWith("image/") && !file.type.startsWith("video/")) {
        this.error = "That file type is not supported.";
        return;
      }
      this.revokeUrl();
      this.objectUrl = URL.createObjectURL(file);
      this.mediaSource = this.objectUrl;
      this.fileName = file.name;
      this.mediaType = file.type.startsWith("video/") ? "video" : "image";
      this.error = "";
    },
    removeFile() {
      this.revokeUrl();
      this.mediaSource = "";
      this.fileName = "";
    },
    submit() {
      if (!this.mediaSource || !this.lensType || !this.mediaType) {
        this.error = "Select a lens type, a media type and a source.";
        return;
      }
      if (this.mediaType === "live" && this.mediaSource.startsWith("blob:")) {
        this.error = "Live streams need an http(s) URL, not a local file.";
        return;
      }
      this.error = "";
      const usingFile = Boolean(this.objectUrl && this.mediaSource === this.objectUrl);
      if (this.objectUrl && !usingFile) {
        this.revokeUrl();
      }
      const sourceName = usingFile ? this.fileName : this.mediaSource;
      // Hand ownership of the object URL to App; do not revoke it on unmount.
      this.objectUrl = "";
      this.$emit("confirm", {
        mediaSource: this.mediaSource,
        lensType: this.lensType,
        mediaType: this.mediaType,
        sourceName,
      });
    },
    cancel() {
      this.$emit("cancel");
    },
    revokeUrl() {
      if (!this.objectUrl) return;
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = "";
    },
    onKeydown(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        this.cancel();
        return;
      }
      if (event.key !== "Tab") return;

      const focusable = [
        ...this.$refs.drawer.querySelectorAll(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        ),
      ].filter((element) => !element.disabled && element.offsetParent !== null);
      if (!focusable.length) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    },
  },
};
</script>
