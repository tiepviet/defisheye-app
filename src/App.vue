<template>
  <div class="min-h-screen bg-slate-100">
    <div
      v-if="view === 'menu'"
      class="flex min-h-screen items-center justify-center p-5"
    >
      <div class="w-full max-w-xl rounded bg-white p-8 shadow-lg md:p-10">
        <h1 class="text-2xl font-bold text-slate-800">Defisheye 360 Viewer</h1>
        <p class="mb-6 mt-1 text-sm text-slate-500">
          View 360° photos, videos, and live streams with fisheye /
          dual-fisheye lenses right in your browser.
        </p>

        <div class="space-y-3">
          <button
            v-if="settings.mediaSource"
            class="block w-full rounded bg-emerald-600 px-4 py-2 font-bold text-white hover:bg-emerald-700"
            @click="view = 'player'"
          >
            ▶ Resume viewer
          </button>
          <button
            class="block w-full rounded bg-blue-500 px-4 py-2 font-bold text-white hover:bg-blue-700"
            @click="showViewerSettings = true"
          >
            Viewer settings
          </button>
          <button
            class="block w-full rounded bg-slate-600 px-4 py-2 font-bold text-white hover:bg-slate-700"
            @click="view = 'lens'"
          >
            Lens calibration
          </button>
        </div>

        <p class="mt-6 text-xs text-slate-500">
          Calibration:
          <span v-if="calibration.circles.length">
            {{ calibration.circles.length }} circles for
            {{ lensLabel(calibration.lensType) }}
          </span>
          <span v-else>using default parameters</span>
        </p>
      </div>
    </div>

    <media-player
      v-if="view === 'player'"
      :key="playerKey"
      :media-source="settings.mediaSource"
      :media-type="settings.mediaType"
      :lens-type="settings.lensType"
      :circles="activeCalibration"
      @close="view = 'menu'"
    />

    <lens-settings
      v-if="view === 'lens'"
      :lens-type="settings.lensType"
      :circles="activeCalibration"
      @apply="applyCalibration"
      @close="view = 'menu'"
    />

    <viewer-settings-popup
      v-if="showViewerSettings"
      @confirm="confirmViewerSettings"
      @cancel="showViewerSettings = false"
    />
  </div>
</template>

<script>
import MediaPlayer from "@/components/MediaPlayer.vue";
import LensSettings from "@/components/LensSettings.vue";
import ViewerSettingsPopup from "@/components/ViewerSettingsPopup.vue";

const LENS_LABELS = {
  equirectangular: "equirectangular",
  fisheye: "fisheye",
  dualfisheye: "dual fisheye",
};

export default {
  name: "App",
  components: {
    MediaPlayer,
    LensSettings,
    ViewerSettingsPopup,
  },
  data() {
    return {
      view: "menu",
      showViewerSettings: false,
      playerKey: 0,
      settings: {
        mediaSource: "",
        mediaType: "",
        lensType: "dualfisheye",
      },
      calibration: {
        lensType: "",
        circles: [],
      },
    };
  },
  computed: {
    activeCalibration() {
      return this.calibration.lensType === this.settings.lensType
        ? this.calibration.circles
        : [];
    },
  },
  methods: {
    confirmViewerSettings({ mediaSource, lensType, mediaType }) {
      // Release the previous local file before replacing it.
      if (this.settings.mediaSource.startsWith("blob:")) {
        URL.revokeObjectURL(this.settings.mediaSource);
      }
      this.settings = { mediaSource, lensType, mediaType };
      this.showViewerSettings = false;
      this.playerKey += 1;
      this.view = "player";
    },
    applyCalibration({ lensType, circles }) {
      this.calibration = { lensType, circles };
      this.view = "menu";
    },
    lensLabel(lensType) {
      return LENS_LABELS[lensType] || lensType;
    },
  },
};
</script>
