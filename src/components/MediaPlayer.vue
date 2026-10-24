<template>
  <div
    ref="container"
    class="fixed inset-0 select-none overflow-hidden bg-black"
    style="touch-action: none"
  >
    <div ref="canvasHost" class="absolute inset-0"></div>

    <div
      v-if="loading"
      class="absolute inset-0 flex items-center justify-center text-white/80"
    >
      <div class="text-center">
        <div
          class="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-2 border-white/30 border-t-white"
        ></div>
        <p>Loading media…</p>
      </div>
    </div>

    <div
      v-else-if="error"
      class="absolute inset-0 flex items-center justify-center p-6"
    >
      <div class="max-w-md rounded bg-white p-6 text-center shadow-lg">
        <p class="mb-2 font-bold text-red-600">Could not load media</p>
        <p class="mb-4 break-all text-sm text-slate-600">{{ error }}</p>
        <button
          class="rounded bg-blue-500 px-4 py-2 font-bold text-white hover:bg-blue-700"
          @click="$emit('close')"
        >
          Back
        </button>
      </div>
    </div>

    <div class="absolute left-4 top-4 flex flex-wrap gap-2">
      <button
        class="rounded bg-white/15 px-4 py-2 text-sm font-semibold text-white backdrop-blur hover:bg-white/25"
        @click="$emit('close')"
      >
        ← Back
      </button>
      <button
        v-if="isVideo && !loading && !error"
        class="rounded bg-white/15 px-4 py-2 text-sm font-semibold text-white backdrop-blur hover:bg-white/25"
        @click="togglePlay"
      >
        {{ playing ? "Pause" : "Play" }}
      </button>
      <button
        v-if="!loading && !error"
        class="rounded bg-white/15 px-4 py-2 text-sm font-semibold text-white backdrop-blur hover:bg-white/25"
        @click="resetView"
      >
        Reset view
      </button>
    </div>

    <div
      v-if="!loading && !error"
      class="absolute right-4 top-4 flex items-center gap-2 rounded bg-white/15 px-3 py-2 text-xs font-semibold text-white backdrop-blur"
    >
      <label for="roll">Roll</label>
      <input
        id="roll"
        v-model.number="roll"
        type="range"
        min="-180"
        max="180"
        step="1"
        class="h-1 w-28 accent-white"
      />
      <span class="w-10 text-right">{{ roll }}°</span>
    </div>

    <p
      v-if="!loading && !error"
      class="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 text-center text-xs text-white/70"
    >
      Drag to look · Scroll or pinch to zoom · Arrow keys to rotate
    </p>
  </div>
</template>

<script>
import Hls from "hls.js";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import {
  DEFAULT_DUAL,
  DEFAULT_FISHEYE,
  dualFisheyeUV,
  fisheyeUV,
} from "@/lib/projection";

const FOV_MIN = 45;
const FOV_MAX = 120;
const FOV_INITIAL = 90;
const ZOOM_SENSITIVITY = 0.05;
const KEY_ROTATION_SPEED = 0.2;
const MEDIA_TIMEOUT = 20000;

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
  props: {
    mediaSource: { type: String, required: true },
    lensType: { type: String, default: "equirectangular" },
    mediaType: { type: String, required: true },
    circles: { type: Array, default: () => [] },
  },
  emits: ["close"],
  data() {
    return {
      loading: true,
      error: "",
      playing: false,
      currentFov: FOV_INITIAL,
      roll: 0,
      disposed: false,
      pinch: null,
    };
  },
  computed: {
    isVideo() {
      return this.mediaType === "video" || this.mediaType === "live";
    },
    isProjected() {
      return this.lensType === "fisheye" || this.lensType === "dualfisheye";
    },
  },
  watch: {
    roll(value) {
      if (this.sphereMesh) {
        this.sphereMesh.rotation.z = (value * Math.PI) / 180;
      }
    },
  },
  mounted() {
    const container = this.$refs.container;
    window.addEventListener("resize", this.onResize);
    document.addEventListener("keydown", this.handleKeyDown);
    container.addEventListener("wheel", this.handleMouseWheel, {
      passive: false,
    });
    container.addEventListener("touchstart", this.onTouchStart, {
      passive: true,
    });
    container.addEventListener("touchmove", this.onTouchMove, {
      passive: false,
    });
    container.addEventListener("touchend", this.onTouchEnd);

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

      this.renderer = new THREE.WebGLRenderer({ antialias: true });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setSize(width, height);
      host.appendChild(this.renderer.domElement);

      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(
        this.currentFov,
        width / height,
        0.25,
        100
      );
      this.camera.position.set(0, 0, 5);

      await this.initMedia();
      if (this.disposed) return;

      this.sphereMesh = new THREE.Mesh(
        this.buildSphereGeometry(),
        new THREE.MeshBasicMaterial({
          map: this.texture,
          // Projected modes map UVs directly to world axes, so the camera must
          // look at the back face instead of a mirrored mesh.
          side: this.isProjected ? THREE.BackSide : THREE.FrontSide,
        })
      );
      this.scene.add(this.sphereMesh);

      this.controls = new OrbitControls(this.camera, this.renderer.domElement);
      this.controls.enableDamping = true;
      this.controls.dampingFactor = 0.1;
      // Zoom is driven by FOV; disable OrbitControls dolly/pan to avoid double zoom.
      this.controls.enableZoom = false;
      this.controls.enablePan = false;
      this.controls.minPolarAngle = 0.01;
      this.controls.maxPolarAngle = Math.PI - 0.01;
      this.controls.update();

      this.loading = false;
      this.onResize();
      this.animate();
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
      video.crossOrigin = "anonymous";
      video.className = "pointer-events-none absolute h-px w-px opacity-0";
      this.$refs.canvasHost.appendChild(video);
      this.mediaElement = video;
      video.addEventListener("play", this.onPlay);
      video.addEventListener("pause", this.onPause);

      const nativeHls = video.canPlayType("application/vnd.apple.mpegurl");
      if (this.mediaType === "live" && !nativeHls && Hls.isSupported()) {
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
    },

    buildSphereGeometry() {
      const geometry = new THREE.SphereGeometry(
        30,
        256,
        128,
        0,
        Math.PI * 2,
        0,
        Math.PI
      );

      if (this.isProjected) {
        const normals = geometry.attributes.normal;
        const uvs = geometry.attributes.uv;
        const single = this.circles[0] || DEFAULT_FISHEYE;
        const top = this.circles[0] || DEFAULT_DUAL.circle1;
        const bottom = this.circles[1] || DEFAULT_DUAL.circle2;

        for (let i = 0; i < normals.count; i += 1) {
          const x = normals.getX(i);
          const y = normals.getY(i);
          const z = normals.getZ(i);
          const [u, v] =
            this.lensType === "fisheye"
              ? fisheyeUV(x, y, z, single)
              : dualFisheyeUV(x, y, z, top, bottom);
          uvs.setXY(i, u, v);
        }
        uvs.needsUpdate = true;
      } else {
        // The default sphere UVs are defined for the outside surface; mirroring
        // the geometry lets the camera inside see the equirectangular texture.
        geometry.scale(-1, 1, 1);
      }

      return geometry;
    },

    animate() {
      this.rafId = requestAnimationFrame(this.animate);
      if (this.isVideo && this.texture) this.texture.needsUpdate = true;
      this.controls?.update();
      this.renderer?.render(this.scene, this.camera);
    },

    onPlay() {
      this.playing = true;
    },

    onPause() {
      this.playing = false;
    },

    togglePlay() {
      if (!this.mediaElement || !this.isVideo) return;
      if (this.mediaElement.paused) {
        this.mediaElement.play().catch(() => {});
      } else {
        this.mediaElement.pause();
      }
    },

    setFov(value) {
      if (!this.camera) return;
      this.currentFov = Math.min(Math.max(value, FOV_MIN), FOV_MAX);
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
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
      const tag = event.target?.tagName;
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;

      const axis = {
        ArrowUp: [1, 0, 0, -1],
        ArrowDown: [1, 0, 0, 1],
        ArrowLeft: [0, 1, 0, 1],
        ArrowRight: [0, 1, 0, -1],
      }[event.key];
      if (!axis) return;

      event.preventDefault();
      this.camera.position.applyAxisAngle(
        new THREE.Vector3(axis[0], axis[1], axis[2]),
        axis[3] * KEY_ROTATION_SPEED
      );
      this.controls.update();
    },

    resetView() {
      if (!this.controls) return;
      this.controls.reset();
      this.roll = 0;
      this.setFov(FOV_INITIAL);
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
      window.removeEventListener("resize", this.onResize);
      document.removeEventListener("keydown", this.handleKeyDown);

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
