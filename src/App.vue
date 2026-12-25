<template>
  <div class="app-bg min-h-screen">
    <!-- HOME -->
    <div v-if="view === 'home'" class="relative min-h-screen overflow-hidden">
      <div class="pointer-events-none absolute inset-0 grid-fade"></div>

      <div class="relative mx-auto flex min-h-screen w-full max-w-6xl flex-col px-5 sm:px-8">
        <header class="flex items-center justify-between py-6">
          <div class="flex items-center gap-3">
            <span
              class="grid h-9 w-9 place-items-center rounded-xl bg-cyan-400/10 text-cyan-300 ring-1 ring-cyan-400/25"
            >
              <app-icon name="lens" :size="20" />
            </span>
            <div>
              <p class="text-sm font-semibold tracking-tight">Defisheye Studio</p>
              <p class="text-[10px] uppercase tracking-[0.2em] text-slate-500">
                360° reprojection
              </p>
            </div>
          </div>
        </header>

        <main class="grid flex-1 items-center gap-8 py-6 lg:grid-cols-[1.35fr_1fr]">
          <section class="animate-fade-up">
            <p class="mb-3 text-[11px] font-semibold uppercase tracking-[0.22em] text-cyan-300/80">
              Fisheye → sphere
            </p>
            <h1 class="max-w-xl text-4xl font-semibold leading-[1.06] tracking-tight sm:text-5xl">
              See the whole frame,
              <span class="block text-slate-400">not just the crop.</span>
            </h1>
            <p class="mt-4 max-w-lg text-sm leading-6 text-slate-400">
              Load 360°, fisheye or dual-fisheye footage and reproject it onto an
              interactive sphere. Calibrate the lens once, then look around with
              the mouse, touch or keyboard.
            </p>

            <div class="panel mt-8 p-2">
              <div
                class="group relative flex cursor-pointer flex-col items-center justify-center gap-3 rounded-[14px] border border-dashed border-white/10 px-6 py-10 text-center transition-colors duration-200"
                :class="
                  dragging
                    ? 'border-cyan-400/60 bg-cyan-400/[0.06]'
                    : 'hover:border-white/25 hover:bg-white/[0.02]'
                "
                role="button"
                tabindex="0"
                aria-label="Drop an image or video, or browse files"
                @dragover.prevent="dragging = true"
                @dragleave.prevent="dragging = false"
                @drop.prevent="onDrop"
                @click="openPicker"
                @keydown.enter.prevent="openPicker"
                @keydown.space.prevent="openPicker"
              >
                <span
                  class="grid h-12 w-12 place-items-center rounded-2xl bg-white/[0.04] text-slate-300 ring-1 ring-white/10 transition-transform duration-200 group-hover:-translate-y-0.5"
                >
                  <app-icon name="upload" :size="22" />
                </span>
                <div>
                  <p class="text-sm font-medium">Drop an image or video</p>
                  <p class="mt-1 text-xs text-slate-500">
                    JPG, PNG, MP4, WebM — or click to browse
                  </p>
                </div>
              </div>
            </div>

            <div class="mt-4 flex flex-wrap gap-3">
              <button class="btn btn-primary" @click="openSettings">
                <app-icon name="play" :size="16" />
                Open viewer
              </button>
              <button class="btn btn-ghost" @click="view = 'lens'">
                <app-icon name="lens" :size="16" />
                Calibrate lens
              </button>
              <button class="btn btn-ghost" @click="openSample">
                <app-icon name="sparkles" :size="16" />
                Try the sample
              </button>
            </div>
            <p v-if="notice" class="mt-3 text-xs text-amber-300">{{ notice }}</p>
          </section>

          <aside class="animate-fade-up space-y-4" style="animation-delay: 90ms">
            <div class="panel p-5">
              <div class="mb-4 flex items-center justify-between gap-3">
                <h2 class="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">
                  Session
                </h2>
                <span v-if="calibrationActive" class="chip chip-accent">
                  <app-icon name="check" :size="12" />
                  calibrated
                </span>
                <span v-else class="chip">default</span>
              </div>
              <dl class="space-y-2.5 text-sm">
                <div class="flex items-center justify-between gap-4">
                  <dt class="text-slate-500">Lens</dt>
                  <dd class="text-right font-medium">{{ lensLabel(settings.lensType) }}</dd>
                </div>
                <div class="flex items-center justify-between gap-4">
                  <dt class="shrink-0 text-slate-500">Source</dt>
                  <dd class="truncate text-right font-medium" :title="settings.sourceName">
                    {{ sourceLabel }}
                  </dd>
                </div>
                <div class="flex items-center justify-between gap-4">
                  <dt class="text-slate-500">Calibration</dt>
                  <dd class="text-right font-medium">
                    {{ calibrationActive ? `${calibration.circles.length} circles` : "Defaults" }}
                  </dd>
                </div>
              </dl>
              <button
                class="btn btn-ghost mt-5 w-full"
                :disabled="!settings.mediaSource"
                @click="view = 'player'"
              >
                <app-icon name="play" :size="16" />
                {{ settings.mediaSource ? "Resume viewer" : "No source yet" }}
              </button>
            </div>

            <div class="panel p-5">
              <h2 class="mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">
                Shortcuts
              </h2>
              <ul class="space-y-2 text-xs text-slate-400">
                <li class="flex items-center justify-between gap-3">
                  <span>Look around</span><span class="kbd">drag</span>
                </li>
                <li class="flex items-center justify-between gap-3">
                  <span>Zoom</span><span class="kbd">scroll</span>
                </li>
                <li class="flex items-center justify-between gap-3">
                  <span>Play / pause</span><span class="kbd">space</span>
                </li>
                <li class="flex items-center justify-between gap-3">
                  <span>Fullscreen</span><span class="kbd">F</span>
                </li>
                <li class="flex items-center justify-between gap-3">
                  <span>Screenshot</span><span class="kbd">S</span>
                </li>
                <li class="flex items-center justify-between gap-3">
                  <span>Reset view</span><span class="kbd">R</span>
                </li>
              </ul>
            </div>
          </aside>
        </main>

        <footer
          class="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] py-4 text-[11px] text-slate-600"
        >
          <span>All processing happens locally — nothing is uploaded.</span>
          <button
            v-if="hasSavedSession"
            class="transition-colors hover:text-slate-300"
            @click="clearSession"
          >
            Clear saved session
          </button>
        </footer>
      </div>
    </div>

    <!-- PLAYER -->
    <media-player
      v-else-if="view === 'player'"
      :key="playerKey"
      :media-source="settings.mediaSource"
      :media-type="settings.mediaType"
      :lens-type="settings.lensType"
      :source-name="settings.sourceName"
      :circles="isSample ? [] : activeCalibration"
      :use-saved-lens="!isSample"
      @close="view = 'home'"
      @retry="playerKey += 1"
    />

    <!-- CALIBRATION -->
    <lens-settings
      v-else-if="view === 'lens'"
      :lens-type="settings.lensType"
      :circles="activeCalibration"
      @apply="applyCalibration"
      @close="view = 'home'"
    />

    <viewer-settings-popup
      v-if="showViewerSettings"
      :initial-file="pendingFile"
      :initial-lens-type="settings.lensType"
      :initial-media-type="settings.mediaType"
      :initial-url="initialUrl"
      @confirm="confirmViewerSettings"
      @cancel="showViewerSettings = false"
    />

    <input
      ref="filePicker"
      type="file"
      accept="image/*,video/*"
      class="hidden"
      @change="onPick"
    />
  </div>
</template>

<script>
import { defineAsyncComponent } from "vue";
import AppIcon from "@/components/AppIcon.vue";
import ViewerSettingsPopup from "@/components/ViewerSettingsPopup.vue";
import { createSampleImage } from "@/lib/sample";
import { clearPrefs, loadPrefs, savePrefs } from "@/lib/storage";

// Three.js, hls.js and Konva load only when their view opens.
const MediaPlayer = defineAsyncComponent(() => import("@/components/MediaPlayer.vue"));
const LensSettings = defineAsyncComponent(() => import("@/components/LensSettings.vue"));

const LENS_LABELS = {
  equirectangular: "Equirectangular",
  fisheye: "Fisheye",
  dualfisheye: "Dual fisheye",
};

const SAMPLE_NAME = "Built-in sample";

const DEFAULT_SETTINGS = {
  mediaSource: "",
  mediaType: "image",
  lensType: "dualfisheye",
  sourceName: "",
};

export default {
  name: "App",
  components: { AppIcon, MediaPlayer, LensSettings, ViewerSettingsPopup },
  data() {
    return {
      view: "home",
      showViewerSettings: false,
      pendingFile: null,
      playerKey: 0,
      dragging: false,
      notice: "",
      noticeTimer: null,
      settings: { ...DEFAULT_SETTINGS },
      calibration: { lensType: "", circles: [] },
      hasSavedSession: false,
    };
  },
  computed: {
    activeCalibration() {
      return this.calibration.lensType === this.settings.lensType
        ? this.calibration.circles
        : [];
    },
    calibrationActive() {
      return (
        this.calibration.lensType === this.settings.lensType &&
        this.calibration.circles.length > 0
      );
    },
    // The sample has a known lens: ignore (and keep) the user's own lens setup.
    isSample() {
      return this.settings.sourceName === SAMPLE_NAME;
    },
    initialUrl() {
      const source = this.settings.mediaSource;
      return source && !source.startsWith("blob:") ? source : "";
    },
    sourceLabel() {
      if (!this.settings.mediaSource) return "No source";
      const name = this.settings.sourceName || this.settings.mediaSource;
      if (name.length <= 34) return name;
      return `${name.slice(0, 20)}…${name.slice(-11)}`;
    },
  },
  watch: {
    settings: {
      deep: true,
      handler() {
        this.persist();
      },
    },
    calibration: {
      deep: true,
      handler() {
        this.persist();
      },
    },
  },
  mounted() {
    const prefs = loadPrefs();
    if (prefs.settings) {
      this.settings = {
        ...this.settings,
        ...prefs.settings,
        mediaSource: prefs.settings.mediaSource || "",
      };
    }
    if (prefs.calibration?.circles) {
      this.calibration = prefs.calibration;
    }
    this.hasSavedSession = Boolean(
      this.settings.mediaSource || this.calibration.circles.length
    );
  },
  beforeUnmount() {
    clearTimeout(this.noticeTimer);
  },
  methods: {
    lensLabel(lensType) {
      return LENS_LABELS[lensType] || lensType;
    },
    openSettings() {
      this.pendingFile = null;
      this.showViewerSettings = true;
    },
    openPicker() {
      this.$refs.filePicker?.click();
    },
    onPick(event) {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (file) this.queueFile(file);
    },
    onDrop(event) {
      this.dragging = false;
      const file = event.dataTransfer?.files?.[0];
      if (file) this.queueFile(file);
    },
    queueFile(file) {
      if (!file.type.startsWith("image/") && !file.type.startsWith("video/")) {
        this.showNotice("That file type is not supported.");
        return;
      }
      this.pendingFile = file;
      this.showViewerSettings = true;
    },
    showNotice(message) {
      this.notice = message;
      clearTimeout(this.noticeTimer);
      this.noticeTimer = setTimeout(() => {
        this.notice = "";
      }, 3200);
    },
    confirmViewerSettings({ mediaSource, lensType, mediaType, sourceName }) {
      if (this.settings.mediaSource.startsWith("blob:")) {
        URL.revokeObjectURL(this.settings.mediaSource);
      }
      this.settings = { mediaSource, lensType, mediaType, sourceName };
      this.showViewerSettings = false;
      this.pendingFile = null;
      this.playerKey += 1;
      this.view = "player";
    },
    async openSample() {
      const blob = await createSampleImage();
      this.confirmViewerSettings({
        mediaSource: URL.createObjectURL(blob),
        lensType: "dualfisheye",
        mediaType: "image",
        sourceName: SAMPLE_NAME,
      });
    },
    applyCalibration({ lensType, circles }) {
      // The viewer only uses a calibration made for the selected lens type.
      this.settings.lensType = lensType;
      this.calibration = { lensType, circles };
      this.view = "home";
    },
    persist() {
      const persistableSource =
        this.settings.mediaSource && !this.settings.mediaSource.startsWith("blob:")
          ? this.settings.mediaSource
          : "";
      savePrefs({
        settings: {
          ...this.settings,
          mediaSource: persistableSource,
          sourceName: persistableSource ? this.settings.sourceName : "",
        },
        calibration: this.calibration,
      });
      this.hasSavedSession = Boolean(
        persistableSource || this.calibration.circles.length
      );
    },
    clearSession() {
      if (this.settings.mediaSource.startsWith("blob:")) {
        URL.revokeObjectURL(this.settings.mediaSource);
      }
      clearPrefs();
      this.settings = { ...DEFAULT_SETTINGS };
      this.calibration = { lensType: "", circles: [] };
      this.hasSavedSession = false;
      this.view = "home";
      this.showNotice("Saved session cleared.");
    },
  },
};
</script>
