<template>
  <div
    ref="container"
    class="fixed inset-0 select-none overflow-hidden bg-black"
    :class="{ 'cursor-none': !chromeVisible && !loading && !error }"
    style="touch-action: none"
    @pointermove="bumpChrome"
    @pointerdown="bumpChrome"
  >
    <div ref="canvasHost" class="absolute inset-0"></div>

    <!-- LOADING -->
    <div
      v-if="loading"
      class="absolute inset-0 grid place-items-center bg-black"
    >
      <div class="flex flex-col items-center gap-4">
        <div class="relative h-12 w-12">
          <div class="absolute inset-0 rounded-full border border-white/10"></div>
          <div
            class="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-cyan-300"
          ></div>
        </div>
        <p class="text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-400">
          Loading media
        </p>
        <p class="max-w-xs truncate text-[11px] text-slate-600">{{ sourceName }}</p>
      </div>
    </div>

    <!-- ERROR -->
    <div v-else-if="error" class="absolute inset-0 grid place-items-center p-6">
      <div class="panel w-full max-w-md p-6">
        <div class="mb-4 flex items-center gap-3">
          <span class="grid h-10 w-10 place-items-center rounded-full bg-red-500/10 text-red-300">
            <app-icon name="x" :size="20" />
          </span>
          <div>
            <p class="font-semibold">Could not load media</p>
            <p class="text-xs text-slate-500">Check the URL, CORS headers or codec support.</p>
          </div>
        </div>
        <p class="mb-5 break-all rounded-lg bg-black/30 p-3 text-xs leading-5 text-slate-400">
          {{ error }}
        </p>
        <div class="flex gap-2">
          <button class="btn btn-primary flex-1" @click="$emit('close')">Back to library</button>
          <button class="btn btn-ghost" @click="$emit('retry')">Retry</button>
        </div>
      </div>
    </div>

    <!-- CHROME -->
    <template v-else>
      <div
        class="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/70 to-transparent"
      ></div>

      <div
        class="absolute inset-x-0 top-0 flex items-center justify-between gap-3 p-3 transition-opacity duration-300 sm:p-4"
        :class="chromeVisible ? 'opacity-100' : 'pointer-events-none opacity-0'"
      >
        <div class="flex min-w-0 items-center gap-2">
          <button
            class="btn btn-ghost btn-icon"
            aria-label="Back to library"
            @click="$emit('close')"
          >
            <app-icon name="back" />
          </button>
          <div class="glass flex min-w-0 items-center gap-2 rounded-full px-3 py-1.5">
            <span class="h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-300"></span>
            <span class="max-w-[40vw] truncate text-xs font-medium text-slate-200 sm:max-w-xs">
              {{ sourceName }}
            </span>
            <span class="hidden shrink-0 text-[10px] uppercase tracking-wider text-slate-500 sm:block">
              {{ lensLabel }}
            </span>
          </div>
          <span v-if="isLive" class="chip chip-accent">
            <span class="h-1.5 w-1.5 animate-pulse rounded-full bg-cyan-300"></span>
            live
          </span>
        </div>

        <div class="flex shrink-0 items-center gap-1.5">
          <button
            class="btn btn-ghost btn-icon"
            aria-label="Keyboard shortcuts"
            @click="showHelp = true"
          >
            <app-icon name="help" />
          </button>
          <button
            class="btn btn-ghost btn-icon"
            :aria-label="isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'"
            @click="toggleFullscreen"
          >
            <app-icon :name="isFullscreen ? 'compress' : 'expand'" />
          </button>
        </div>
      </div>

      <div
        class="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-black/80 to-transparent"
      ></div>

      <div
        class="absolute inset-x-0 bottom-0 p-3 transition-opacity duration-300 sm:p-4"
        :class="chromeVisible ? 'opacity-100' : 'pointer-events-none opacity-0'"
      >
        <div class="mx-auto max-w-4xl">
          <div v-if="isVideo && !isLive" class="mb-3 flex items-center gap-3 px-1">
            <span class="w-12 text-right font-mono text-[11px] tabular-nums text-slate-400">
              {{ formatTime(currentTime) }}
            </span>
            <input
              class="slider w-full"
              type="range"
              min="0"
              :max="duration || 0"
              step="0.05"
              :value="currentTime"
              :style="timelineStyle"
              aria-label="Seek"
              @input="onSeek"
            />
            <span class="w-12 font-mono text-[11px] tabular-nums text-slate-500">
              {{ formatTime(duration) }}
            </span>
          </div>

          <div class="glass flex flex-wrap items-center gap-1.5 rounded-2xl px-2.5 py-2">
            <button
              v-if="isVideo"
              class="btn btn-ghost btn-icon"
              :aria-label="playing ? 'Pause' : 'Play'"
              @click="togglePlay"
            >
              <app-icon :name="playing ? 'pause' : 'play'" />
            </button>
            <button
              v-if="isVideo"
              class="btn btn-ghost btn-icon"
              :aria-label="muted ? 'Unmute' : 'Mute'"
              :aria-pressed="muted"
              @click="toggleMute"
            >
              <app-icon :name="muted ? 'mute' : 'volume'" />
            </button>

            <div class="mx-1 hidden h-5 w-px bg-white/10 sm:block"></div>

            <div class="flex items-center gap-2 px-1">
              <span class="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Roll
              </span>
              <input
                v-model.number="roll"
                type="range"
                min="-180"
                max="180"
                step="1"
                class="slider w-24 sm:w-32"
                aria-label="Roll"
              />
              <span class="w-9 font-mono text-[11px] tabular-nums text-slate-400">
                {{ roll }}°
              </span>
            </div>

            <div class="mx-1 hidden h-5 w-px bg-white/10 sm:block"></div>
            <div v-if="isProjected" class="flex items-center gap-2 px-1">
              <span class="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Lens
              </span>
              <input
                v-model.number="lensFov"
                type="range"
                :min="lensFovRange[0]"
                :max="lensFovRange[1]"
                step="1"
                class="slider w-24 sm:w-32"
                aria-label="Lens field of view"
              />
              <span class="w-9 font-mono text-[11px] tabular-nums text-slate-400">
                {{ lensFov }}°
              </span>
            </div>
            <span class="chip font-mono">FOV {{ Math.round(currentFov) }}°</span>

            <div class="ml-auto flex items-center gap-1.5">
              <button
                class="btn btn-ghost btn-icon"
                aria-label="Reset view"
                @click="resetView"
              >
                <app-icon name="reset" />
              </button>
              <button
                class="btn btn-ghost btn-icon"
                aria-label="Save screenshot"
                @click="capture"
              >
                <app-icon name="camera" />
              </button>
              <button
                class="btn btn-ghost btn-icon"
                :aria-label="isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'"
                @click="toggleFullscreen"
              >
                <app-icon :name="isFullscreen ? 'compress' : 'expand'" />
              </button>
            </div>
          </div>

          <p class="mt-2 text-center text-[10px] text-slate-500">
            Drag to look · Scroll or pinch to zoom ·
            <button
              class="underline decoration-white/20 underline-offset-2 transition-colors hover:text-slate-300"
              @click="showHelp = true"
            >
              keyboard shortcuts
            </button>
          </p>
        </div>
      </div>

      <transition name="fade">
        <div
          v-if="toast"
          class="pointer-events-none absolute left-1/2 top-16 -translate-x-1/2 rounded-full bg-black/75 px-3 py-1.5 text-xs text-slate-200 ring-1 ring-white/10"
          role="status"
        >
          {{ toast }}
        </div>
      </transition>

      <!-- SHORTCUTS -->
      <Teleport to="body">
        <div
          v-if="showHelp"
          class="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-sm"
          @click.self="showHelp = false"
        >
          <div
            class="panel w-full max-w-md p-5"
            role="dialog"
            aria-modal="true"
            aria-labelledby="shortcuts-title"
          >
            <div class="mb-4 flex items-center justify-between">
              <h2 id="shortcuts-title" class="font-semibold">Keyboard shortcuts</h2>
              <button
                ref="helpClose"
                class="btn btn-ghost btn-icon"
                aria-label="Close shortcuts"
                @click="showHelp = false"
              >
                <app-icon name="x" />
              </button>
            </div>
            <dl class="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 text-sm">
              <template v-for="shortcut in shortcuts" :key="shortcut.action">
                <dt class="text-slate-400">{{ shortcut.action }}</dt>
                <dd class="text-right">
                  <span v-for="key in shortcut.keys" :key="key" class="kbd ml-1">{{ key }}</span>
                </dd>
              </template>
            </dl>
            <p class="mt-4 text-[11px] leading-4 text-slate-500">
              On touch devices, use one finger to look and two fingers to zoom.
              The roll slider corrects cameras mounted at an angle.
            </p>
          </div>
        </div>
      </Teleport>
    </template>
  </div>
</template>

<script>
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import AppIcon from "@/components/AppIcon.vue";
import { DEFAULT_LENS_FOV } from "@/lib/projection";
import { buildSphereGeometry } from "@/lib/sphere";
import { loadPrefs, savePrefs } from "@/lib/storage";
import { turnCamera } from "@/lib/view";

const FOV_MIN = 45;
const FOV_MAX = 120;
const FOV_INITIAL = 90;
const ZOOM_SENSITIVITY = 0.05;
const KEY_ROTATION_SPEED = 0.2;
const MEDIA_TIMEOUT = 20000;
// OrbitControls needs a non-zero distance; keep the camera at the sphere center.
const CAMERA_DISTANCE = 0.01;
const LENS_FOV_RANGE = { fisheye: [120, 360], dualfisheye: [160, 240] };

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () =>
      reject(new Error("Could not load image (check the URL or CORS)."));
    image.src = src;
  });
}

function waitForMedia(video) {
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      clearTimeout(timer);
      video.removeEventListener("loadeddata", onLoaded);
      video.removeEventListener("error", onError);
    };
    const onLoaded = () => {
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      reject(new Error("Could not load video/stream (check the URL or CORS)."));
    };
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error("Timed out while loading media (20 seconds)."));
    }, MEDIA_TIMEOUT);

    video.addEventListener("loadeddata", onLoaded);
    video.addEventListener("error", onError);
    video.play().catch(() => {});
  });
}

function touchDistance(event) {
  const [a, b] = event.touches;
  return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
}

export default {
  name: "MediaPlayer",
  components: { AppIcon },
  props: {
    mediaSource: { type: String, required: true },
    lensType: { type: String, default: "equirectangular" },
    mediaType: { type: String, required: true },
    sourceName: { type: String, default: "" },
    circles: { type: Array, default: () => [] },
    useSavedLens: { type: Boolean, default: true },
  },
  emits: ["close", "retry"],
  data() {
    const prefs = this.useSavedLens ? loadPrefs() : {};
    const storedRoll = Number(prefs.roll);
    const [fovMin, fovMax] = LENS_FOV_RANGE[this.lensType] || [];
    const storedLensFov = Number(prefs.lensFov?.[this.lensType]);
    return {
      loading: true,
      error: "",
      playing: false,
      currentTime: 0,
      duration: 0,
      muted: true,
      currentFov: FOV_INITIAL,
      roll: Number.isFinite(storedRoll) ? Math.min(180, Math.max(-180, storedRoll)) : 0,
      lensFov:
        storedLensFov >= fovMin && storedLensFov <= fovMax
          ? storedLensFov
          : DEFAULT_LENS_FOV[this.lensType],
      disposed: false,
      pinch: null,
      rafId: null,
      chromeVisible: true,
      chromeTimer: null,
      rollSaveTimer: null,
      toast: "",
      toastTimer: null,
      showHelp: false,
      isFullscreen: false,
      shortcuts: [
        { action: "Look around", keys: ["drag", "arrows"] },
        { action: "Zoom", keys: ["scroll", "pinch"] },
        { action: "Play / pause", keys: ["space"] },
        { action: "Fullscreen", keys: ["F"] },
        { action: "Reset view", keys: ["R"] },
        { action: "Screenshot", keys: ["S"] },
        { action: "Shortcuts", keys: ["?"] },
        { action: "Back to library", keys: ["Esc"] },
      ],
    };
  },
  computed: {
    isVideo() {
      return this.mediaType === "video" || this.mediaType === "live";
    },
    isLive() {
      return this.mediaType === "live";
    },
    isProjected() {
      return this.lensType === "fisheye" || this.lensType === "dualfisheye";
    },
    lensFovRange() {
      return LENS_FOV_RANGE[this.lensType];
    },
    lensLabel() {
      return {
        equirectangular: "Equirectangular",
        fisheye: "Fisheye",
        dualfisheye: "Dual fisheye",
      }[this.lensType] || this.lensType;
    },
    progress() {
      return this.duration > 0 ? (this.currentTime / this.duration) * 100 : 0;
    },
    timelineStyle() {
      return {
        background: `linear-gradient(to right, var(--accent) ${this.progress}%, rgba(255,255,255,0.14) ${this.progress}%)`,
      };
    },
  },
  watch: {
    roll(value) {
      if (this.sphereMesh) {
        this.sphereMesh.rotation.z = (value * Math.PI) / 180;
      }
      clearTimeout(this.rollSaveTimer);
      if (!this.useSavedLens) return;
      this.rollSaveTimer = setTimeout(() => savePrefs({ roll: value }), 200);
    },
    lensFov(value) {
      if (this.sphereMesh) {
        this.sphereMesh.geometry.dispose();
        this.sphereMesh.geometry = this.createGeometry();
      }
      if (!this.useSavedLens) return;
      savePrefs({ lensFov: { ...loadPrefs().lensFov, [this.lensType]: value } });
    },
    playing() {
      this.bumpChrome();
    },
    showHelp(value) {
      if (value) {
        clearTimeout(this.chromeTimer);
        this.chromeVisible = true;
        this.$nextTick(() => this.$refs.helpClose?.focus());
      } else {
        this.bumpChrome();
      }
    },
  },
  mounted() {
    const container = this.$refs.container;
    window.addEventListener("resize", this.onResize);
    document.addEventListener("keydown", this.handleKeyDown);
    document.addEventListener("fullscreenchange", this.onFullscreenChange);
    document.addEventListener("visibilitychange", this.onVisibilityChange);
    container.addEventListener("wheel", this.handleMouseWheel, { passive: false });
    container.addEventListener("touchstart", this.onTouchStart, { passive: true });
    container.addEventListener("touchmove", this.onTouchMove, { passive: false });
    container.addEventListener("touchend", this.onTouchEnd);

    this.bumpChrome();
    this.init().catch((error) => this.fail(error));
  },
  beforeUnmount() {
    this.dispose();
  },
  methods: {
    async init() {
      const host = this.$refs.canvasHost;
      const width = host.clientWidth || window.innerWidth;
      const height = host.clientHeight || window.innerHeight;

      this.renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: "high-performance",
      });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setSize(width, height);
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      host.appendChild(this.renderer.domElement);

      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(
        this.currentFov,
        width / height,
        0.25,
        100
      );
      this.camera.position.set(0, 0, CAMERA_DISTANCE);

      await this.initMedia();
      if (this.disposed) return;

      this.sphereMesh = new THREE.Mesh(
        this.createGeometry(),
        new THREE.MeshBasicMaterial({
          map: this.texture,
          // Projected modes map UVs directly to world axes, so the camera must
          // look at the back face instead of a mirrored mesh.
          side: this.isProjected ? THREE.BackSide : THREE.FrontSide,
        })
      );
      this.sphereMesh.rotation.z = (this.roll * Math.PI) / 180;
      this.scene.add(this.sphereMesh);

      this.controls = new OrbitControls(this.camera, this.renderer.domElement);
      this.controls.enableDamping = true;
      this.controls.dampingFactor = 0.1;
      // Zoom is driven by FOV; disable OrbitControls dolly/pan to avoid double zoom.
      this.controls.enableZoom = false;
      this.controls.enablePan = false;
      this.controls.minPolarAngle = 0.01;
      this.controls.maxPolarAngle = Math.PI - 0.01;
      this.setFov(this.currentFov);
      this.controls.update();

      this.loading = false;
      this.onResize();
      this.animate();
      this.bumpChrome();
    },

    async initMedia() {
      if (!this.mediaSource) throw new Error("No media source provided.");

      if (this.mediaType === "image") {
        const image = await loadImage(this.mediaSource);
        if (this.disposed) return;
        this.mediaElement = image;
        this.texture = new THREE.Texture(image);
        this.texture.colorSpace = THREE.SRGBColorSpace;
        this.texture.needsUpdate = true;
        return;
      }

      if (this.mediaType !== "video" && this.mediaType !== "live") {
        throw new Error(`Unsupported media type: ${this.mediaType}`);
      }

      const video = document.createElement("video");
      video.loop = true;
      video.muted = true;
      video.autoplay = true;
      video.playsInline = true;
      video.preload = "auto";
      video.crossOrigin = "anonymous";
      video.className = "pointer-events-none absolute h-px w-px opacity-0";
      this.$refs.canvasHost.appendChild(video);
      this.mediaElement = video;
      video.addEventListener("play", this.onPlay);
      video.addEventListener("pause", this.onPause);
      video.addEventListener("timeupdate", this.onTimeUpdate);
      video.addEventListener("loadedmetadata", this.onLoadedMetadata);
      video.addEventListener("volumechange", this.onVolumeChange);

      const nativeHls = video.canPlayType("application/vnd.apple.mpegurl");
      const Hls =
        this.mediaType === "live" && !nativeHls ? (await import("hls.js")).default : null;
      if (this.disposed) return;
      if (Hls?.isSupported()) {
        this.hls = new Hls();
        this.hls.on(Hls.Events.ERROR, (_event, data) => {
          if (data.fatal) {
            this.fail(new Error(`HLS stream error: ${data.details}`));
          }
        });
        this.hls.loadSource(this.mediaSource);
        this.hls.attachMedia(video);
      } else {
        video.src = this.mediaSource;
      }

      await waitForMedia(video);
      if (this.disposed) return;

      this.texture = new THREE.VideoTexture(video);
      this.texture.colorSpace = THREE.SRGBColorSpace;
      this.playing = !video.paused;
      this.muted = video.muted;
      this.duration = Number.isFinite(video.duration) ? video.duration : 0;
    },

    createGeometry() {
      return buildSphereGeometry({
        lensType: this.lensType,
        circles: this.circles,
        lensFov: this.lensFov,
      });
    },

    animate() {
      this.rafId = requestAnimationFrame(this.animate);
      if (this.isVideo && this.texture) this.texture.needsUpdate = true;
      this.controls?.update();
      this.renderer?.render(this.scene, this.camera);
    },

    onVisibilityChange() {
      if (this.disposed) return;
      if (document.hidden) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      } else if (!this.rafId && !this.loading) {
        this.animate();
      }
    },

    onPlay() {
      this.playing = true;
    },

    onPause() {
      this.playing = false;
    },

    onTimeUpdate() {
      if (this.mediaElement) this.currentTime = this.mediaElement.currentTime;
    },

    onLoadedMetadata() {
      if (!this.mediaElement) return;
      this.duration = Number.isFinite(this.mediaElement.duration)
        ? this.mediaElement.duration
        : 0;
    },

    onVolumeChange() {
      if (this.mediaElement) this.muted = this.mediaElement.muted;
    },

    onSeek(event) {
      const value = Number(event.target.value);
      this.currentTime = value;
      if (this.mediaElement) this.mediaElement.currentTime = value;
    },

    formatTime(value) {
      if (!Number.isFinite(value) || value < 0) return "0:00";
      const total = Math.floor(value);
      const hours = Math.floor(total / 3600);
      const minutes = Math.floor((total % 3600) / 60);
      const seconds = total % 60;
      if (hours > 0) {
        return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
      }
      return `${minutes}:${String(seconds).padStart(2, "0")}`;
    },

    togglePlay() {
      if (!this.mediaElement || !this.isVideo) return;
      if (this.mediaElement.paused) {
        this.mediaElement.play().catch(() => {});
      } else {
        this.mediaElement.pause();
      }
    },

    toggleMute() {
      if (!this.mediaElement || !this.isVideo) return;
      this.mediaElement.muted = !this.mediaElement.muted;
    },

    setFov(value) {
      if (!this.camera) return;
      this.currentFov = Math.min(Math.max(value, FOV_MIN), FOV_MAX);
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
      // Negative: the picture follows the pointer, at the same speed at any zoom.
      if (this.controls) this.controls.rotateSpeed = -this.currentFov / 360;
    },

    handleMouseWheel(event) {
      event.preventDefault();
      this.setFov(this.currentFov - event.deltaY * ZOOM_SENSITIVITY);
    },

    onTouchStart(event) {
      if (event.touches.length === 2) {
        this.pinch = { distance: touchDistance(event), fov: this.currentFov };
      }
    },

    onTouchMove(event) {
      if (event.touches.length !== 2 || !this.pinch) return;
      const distance = touchDistance(event);
      if (distance > 0) {
        event.preventDefault();
        this.setFov(this.pinch.fov * (this.pinch.distance / distance));
      }
    },

    onTouchEnd(event) {
      if (event.touches.length < 2) this.pinch = null;
    },

    handleKeyDown(event) {
      if (!this.camera || !this.controls) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      const key = event.key;

      if (key === "Escape") {
        if (this.showHelp) {
          this.showHelp = false;
          return;
        }
        if (document.fullscreenElement) return;
        this.$emit("close");
        return;
      }

      const tag = event.target?.tagName;
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
      if (tag === "BUTTON" && (key === " " || key === "Enter")) return;

      if (key === "?" || key.toLowerCase() === "h") {
        event.preventDefault();
        this.showHelp = !this.showHelp;
        return;
      }

      if (key.toLowerCase() === "f") {
        event.preventDefault();
        this.toggleFullscreen();
        return;
      }

      if (key.toLowerCase() === "r") {
        event.preventDefault();
        this.resetView();
        return;
      }

      if (key.toLowerCase() === "s") {
        event.preventDefault();
        this.capture();
        return;
      }

      if (key === " " && this.isVideo) {
        event.preventDefault();
        this.togglePlay();
        return;
      }

      if (key === "+" || key === "=") {
        event.preventDefault();
        this.setFov(this.currentFov - 5);
        return;
      }

      if (key === "-" || key === "_") {
        event.preventDefault();
        this.setFov(this.currentFov + 5);
        return;
      }

      const turn = {
        ArrowUp: [0, KEY_ROTATION_SPEED],
        ArrowDown: [0, -KEY_ROTATION_SPEED],
        ArrowLeft: [-KEY_ROTATION_SPEED, 0],
        ArrowRight: [KEY_ROTATION_SPEED, 0],
      }[key];
      if (!turn) return;

      event.preventDefault();
      this.bumpChrome();
      turnCamera(this.camera.position, ...turn);
      this.controls.update();
    },

    resetView() {
      if (!this.controls) return;
      this.controls.reset();
      this.roll = 0;
      this.setFov(FOV_INITIAL);
      this.bumpChrome();
    },

    bumpChrome() {
      this.chromeVisible = true;
      clearTimeout(this.chromeTimer);
      if (this.playing && !this.showHelp) {
        this.chromeTimer = setTimeout(() => {
          this.chromeVisible = false;
        }, 2800);
      }
    },

    async toggleFullscreen() {
      try {
        if (document.fullscreenElement) {
          await document.exitFullscreen();
        } else {
          await this.$refs.container?.requestFullscreen();
        }
      } catch {
        this.showToast("Fullscreen is not available.");
      }
    },

    onFullscreenChange() {
      this.isFullscreen = document.fullscreenElement === this.$refs.container;
      this.onResize();
    },

    capture() {
      if (!this.renderer) return;
      this.renderer.render(this.scene, this.camera);
      this.renderer.domElement.toBlob((blob) => {
        if (!blob) {
          this.showToast("Could not capture the frame.");
          return;
        }
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `defisheye-${Date.now()}.png`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
        this.showToast("Screenshot saved");
      }, "image/png");
    },

    showToast(message) {
      this.toast = message;
      clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => {
        this.toast = "";
      }, 2200);
    },

    onResize() {
      const host = this.$refs.canvasHost;
      if (!host || !this.camera || !this.renderer) return;
      const width = host.clientWidth;
      const height = host.clientHeight;
      if (!width || !height) return;

      this.camera.aspect = width / height;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(width, height);
    },

    fail(error) {
      if (this.disposed || this.error) return;
      this.error = error?.message || String(error);
      this.loading = false;
      this.dispose();
    },

    dispose() {
      if (this.disposed) return;
      this.disposed = true;

      cancelAnimationFrame(this.rafId);
      clearTimeout(this.chromeTimer);
      clearTimeout(this.rollSaveTimer);
      clearTimeout(this.toastTimer);
      window.removeEventListener("resize", this.onResize);
      document.removeEventListener("keydown", this.handleKeyDown);
      document.removeEventListener("fullscreenchange", this.onFullscreenChange);
      document.removeEventListener("visibilitychange", this.onVisibilityChange);

      const container = this.$refs.container;
      if (container) {
        container.removeEventListener("wheel", this.handleMouseWheel);
        container.removeEventListener("touchstart", this.onTouchStart);
        container.removeEventListener("touchmove", this.onTouchMove);
        container.removeEventListener("touchend", this.onTouchEnd);
      }

      this.controls?.dispose();
      this.hls?.destroy();

      if (this.mediaElement) {
        this.mediaElement.removeEventListener?.("play", this.onPlay);
        this.mediaElement.removeEventListener?.("pause", this.onPause);
        this.mediaElement.removeEventListener?.("timeupdate", this.onTimeUpdate);
        this.mediaElement.removeEventListener?.("loadedmetadata", this.onLoadedMetadata);
        this.mediaElement.removeEventListener?.("volumechange", this.onVolumeChange);
        if (this.mediaElement.tagName === "VIDEO") {
          this.mediaElement.pause();
          this.mediaElement.removeAttribute("src");
          this.mediaElement.load();
        }
        this.mediaElement.remove?.();
      }

      this.texture?.dispose();
      this.sphereMesh?.geometry?.dispose();
      this.sphereMesh?.material?.dispose();
      this.renderer?.dispose();
      this.renderer?.domElement?.remove();

      this.renderer = null;
      this.scene = null;
      this.camera = null;
      this.controls = null;
      this.texture = null;
      this.sphereMesh = null;
      this.mediaElement = null;
    },
  },
};
</script>
