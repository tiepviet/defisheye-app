<template>
  <div class="app-bg min-h-screen">
    <header
      class="sticky top-0 z-20 border-b border-white/[0.06] bg-[#07090c]/85 backdrop-blur-md"
    >
      <div class="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3">
        <button class="btn btn-ghost btn-icon" aria-label="Back to library" @click="$emit('close')">
          <app-icon name="back" />
        </button>
        <div class="min-w-0">
          <h1 class="text-sm font-semibold tracking-tight">Lens calibration</h1>
          <p class="text-[11px] text-slate-500">Fit the lens circle(s) on a still frame</p>
        </div>

        <div class="ml-auto flex flex-wrap items-center gap-2">
          <button
            class="btn btn-ghost"
            :disabled="!imageReady || detecting"
            @click="autoDetect()"
          >
            <span
              v-if="detecting"
              class="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/20 border-t-cyan-300"
            ></span>
            <app-icon v-else name="sparkles" :size="16" />
            {{ detecting ? "Detecting…" : "Auto-detect" }}
          </button>
          <button class="btn btn-ghost" :disabled="!imageReady" @click="resetCircles">
            Reset
          </button>
          <button class="btn btn-primary" :disabled="!imageReady" @click="apply">
            Apply calibration
          </button>
        </div>
      </div>
    </header>

    <main class="mx-auto grid max-w-7xl gap-4 px-4 py-5 lg:grid-cols-[minmax(0,1fr)_330px]">
      <section class="panel overflow-hidden p-3">
        <div class="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
          <div class="flex flex-wrap items-center gap-2">
            <span class="chip">{{ dual ? "dual fisheye" : "single fisheye" }}</span>
            <span v-if="imageReady" class="font-mono text-[11px] text-slate-500">
              {{ imageWidth }}×{{ imageHeight }} px · {{ Math.round(scale * 100) }}%
            </span>
          </div>
          <button class="btn btn-ghost text-xs" @click="pickFile">
            <app-icon name="upload" :size="15" />
            {{ imageReady ? "Replace image" : "Choose image" }}
          </button>
        </div>

        <div
          ref="stageHost"
          class="relative grid min-h-[300px] place-items-center overflow-auto rounded-xl bg-black/40 p-2 transition-colors duration-150"
          :class="dragging ? 'ring-2 ring-cyan-400/60' : ''"
          @dragover.prevent="dragging = true"
          @dragleave.prevent="dragging = false"
          @drop.prevent="onDrop"
        >
          <div ref="stageContainer"></div>

          <div v-if="!imageReady" class="absolute inset-0 grid place-items-center p-6">
            <div class="max-w-xs text-center">
              <span
                class="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-white/[0.04] text-slate-400 ring-1 ring-white/10"
              >
                <app-icon name="image" :size="22" />
              </span>
              <p class="mt-3 text-sm font-medium">Drop a still frame here</p>
              <p class="mt-1 text-xs leading-5 text-slate-500">
                A single frame from the camera works best. JPG, PNG or WebP.
              </p>
              <button class="btn btn-ghost mx-auto mt-4" @click="pickFile">
                <app-icon name="upload" :size="15" /> Choose image
              </button>
            </div>
          </div>
        </div>

        <p v-if="error" role="alert" class="mt-3 rounded-lg border border-amber-400/20 bg-amber-400/10 px-3 py-2 text-xs text-amber-200">
          {{ error }}
        </p>
        <p v-else-if="imageReady" class="mt-3 px-1 text-[11px] text-slate-500">
          Drag a circle to move it · drag a corner to resize · use the fields on the right for exact values.
        </p>

        <input
          ref="fileInput"
          type="file"
          accept="image/*"
          class="hidden"
          @change="handleFileUpload"
        />
      </section>

      <aside class="space-y-3">
        <div class="panel p-4">
          <h2 class="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">Mode</h2>
          <div class="mt-3 grid grid-cols-2 gap-2" role="group" aria-label="Calibration mode">
            <button
              type="button"
              class="seg"
              :class="{ 'seg-active': !dual }"
              :aria-pressed="!dual"
              @click="setDual(false)"
            >
              Single lens
            </button>
            <button
              type="button"
              class="seg"
              :class="{ 'seg-active': dual }"
              :aria-pressed="dual"
              @click="setDual(true)"
            >
              Dual lens
            </button>
          </div>
        </div>

        <div v-for="(circle, index) in visibleCircles" :key="index" class="panel p-4">
          <div class="mb-3 flex items-center justify-between">
            <h2 class="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">
              Circle {{ index + 1 }}
            </h2>
            <span
              class="h-2 w-2 rounded-full"
              :style="{ background: index === 0 ? '#fb7185' : '#22d3ee' }"
            ></span>
          </div>

          <div class="grid grid-cols-3 gap-2">
            <label class="text-[10px] font-medium uppercase tracking-wider text-slate-500">
              X
              <input
                class="field mt-1 font-mono text-xs"
                type="number"
                step="1"
                :value="Math.round(circle.cx)"
                @change="updateCircle(index, 'cx', $event)"
              />
            </label>
            <label class="text-[10px] font-medium uppercase tracking-wider text-slate-500">
              Y
              <input
                class="field mt-1 font-mono text-xs"
                type="number"
                step="1"
                :value="Math.round(circle.cy)"
                @change="updateCircle(index, 'cy', $event)"
              />
            </label>
            <label class="text-[10px] font-medium uppercase tracking-wider text-slate-500">
              R
              <input
                class="field mt-1 font-mono text-xs"
                type="number"
                step="1"
                min="10"
                :value="Math.round(circle.r)"
                @change="updateCircle(index, 'r', $event)"
              />
            </label>
          </div>

          <p class="mt-3 font-mono text-[10px] leading-5 text-slate-500">
            normalized x={{ circle.x.toFixed(4) }} · y={{ circle.y.toFixed(4) }}<br />
            rx={{ circle.rx.toFixed(4) }} · ry={{ circle.ry.toFixed(4) }}
          </p>
        </div>

        <div class="panel p-4 text-[11px] leading-5 text-slate-500">
          <p class="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">
            Tips
          </p>
          <p>The circle should sit on the lens border, just inside the black frame.</p>
          <p class="mt-2">Auto-detect finds the lens disk from the dark frame and derives its bounding circle.</p>
          <p class="mt-2">Calibration is stored per lens type and reused in the viewer.</p>
        </div>
      </aside>
    </main>
  </div>
</template>

<script>
import Konva from "konva";
import AppIcon from "@/components/AppIcon.vue";
import { detectCircles } from "@/lib/detectCircles";
import { normalizeCircle } from "@/lib/projection";

export default {
  name: "LensSettings",
  components: { AppIcon },
  props: {
    lensType: { type: String, default: "dualfisheye" },
    circles: { type: Array, default: () => [] },
  },
  emits: ["apply", "close"],
  data() {
    return {
      dual: this.circles.length
        ? this.circles.length === 2
        : this.lensType === "dualfisheye",
      imageReady: false,
      imageWidth: 0,
      imageHeight: 0,
      scale: 1,
      circleInfo: [],
      savedCircles: this.circles,
      error: "",
      objectUrl: "",
      dragging: false,
      detecting: false,
    };
  },
  computed: {
    visibleCircles() {
      return this.circleInfo.slice(0, this.dual ? 2 : 1);
    },
  },
  watch: {
    dual() {
      if (!this.imageReady) return;
      this.savedCircles = this.circleInfo;
      this.buildStage(this.imageElement);
    },
  },
  mounted() {
    window.addEventListener("resize", this.onResize);
  },
  beforeUnmount() {
    window.removeEventListener("resize", this.onResize);
    this.destroyStage();
    this.revokeUrl();
  },
  methods: {
    pickFile() {
      this.$refs.fileInput?.click();
    },
    handleFileUpload(event) {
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
      if (!file.type.startsWith("image/")) {
        this.error = "Only image files are supported here.";
        return;
      }
      this.error = "";
      this.revokeUrl();
      this.objectUrl = URL.createObjectURL(file);
      // The first frame opens with the saved calibration; later ones start over.
      if (this.imageElement) this.savedCircles = [];
      this.loadImage(this.objectUrl);
    },
    loadImage(src) {
      this.destroyStage();
      this.imageReady = false;
      const image = new Image();
      image.onload = () => {
        this.imageWidth = image.naturalWidth;
        this.imageHeight = image.naturalHeight;
        this.buildStage(image);
      };
      image.onerror = () => {
        this.error = "Could not read the image.";
        this.imageElement = null;
      };
      image.src = src;
    },
    onResize() {
      if (!this.imageReady) return;
      this.savedCircles = this.circleInfo;
      this.buildStage(this.imageElement);
    },
    buildStage(image) {
      this.destroyStage();
      this.imageElement = image;

      const hostWidth = this.$refs.stageHost?.clientWidth || window.innerWidth;
      const maxWidth = Math.min(1000, Math.max(hostWidth - 16, 280));
      const scale = maxWidth / this.imageWidth;
      const width = Math.round(this.imageWidth * scale);
      const height = Math.round(this.imageHeight * scale);
      this.scale = scale;

      const stage = new Konva.Stage({
        container: this.$refs.stageContainer,
        width,
        height,
      });
      const layer = new Konva.Layer();
      layer.add(new Konva.Image({ image, width, height }));
      stage.add(layer);

      const count = this.dual ? 2 : 1;
      const defaultRadius =
        (this.dual
          ? Math.min(width / 4, height / 2)
          : Math.min(width, height) / 2) * 0.9;
      const defaults = this.dual
        ? [
            { x: width * 0.25, y: height / 2 },
            { x: width * 0.75, y: height / 2 },
          ]
        : [{ x: width / 2, y: height / 2 }];

      this.nodes = [];
      for (let i = 0; i < count; i += 1) {
        const saved = this.savedCircles[i];
        const node = new Konva.Circle({
          x: saved ? saved.x * width : defaults[i].x,
          y: saved ? saved.y * height : defaults[i].y,
          radius: saved ? Math.max(saved.rx * width, 10) : defaultRadius,
          stroke: i === 0 ? "#fb7185" : "#22d3ee",
          strokeWidth: 2,
          fill: "rgba(34, 211, 238, 0.04)",
          draggable: true,
          dragBoundFunc: (pos) => this.clampPosition(pos, node),
        });
        node.on("dragmove", this.syncInfo);
        node.on("mousedown touchstart", () => this.selectNode(node));
        layer.add(node);
        this.nodes.push(node);
      }

      this.transformer = new Konva.Transformer({
        rotateEnabled: false,
        keepRatio: true,
        enabledAnchors: ["top-left", "top-right", "bottom-left", "bottom-right"],
        borderStroke: "#94a3b8",
        anchorStroke: "#94a3b8",
        anchorFill: "#0b0f15",
      });
      this.transformer.boundBoxFunc((oldBox, newBox) =>
        newBox.width < 20 || newBox.height < 20 ? oldBox : newBox
      );
      layer.add(this.transformer);

      stage.on("mousedown touchstart", (event) => {
        if (event.target === stage) this.transformer.nodes([]);
      });

      this.transformer.on("transformend", () => {
        const node = this.activeNode;
        if (!node) return;
        const radius = node.radius() * Math.max(node.scaleX(), node.scaleY());
        node.scale({ x: 1, y: 1 });
        node.radius(Math.min(radius, Math.max(width, height)));
        this.keepInside(node);
        this.syncInfo();
      });

      this.stage = stage;
      this.layer = layer;
      this.selectNode(this.nodes[0]);
      this.imageReady = true;
      this.syncInfo();
      stage.draw();

      if (!this.savedCircles.length) {
        this.autoDetect({ silent: true });
      }
    },
    async autoDetect({ silent = false } = {}) {
      if (!this.imageElement || !this.imageReady) return 0;
      this.detecting = true;
      if (!silent) this.error = "";
      try {
        const scale = Math.min(1, 720 / Math.max(this.imageWidth, this.imageHeight));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(this.imageWidth * scale));
        canvas.height = Math.max(1, Math.round(this.imageHeight * scale));
        const context = canvas.getContext("2d", { willReadFrequently: true });
        context.drawImage(this.imageElement, 0, 0, canvas.width, canvas.height);
        const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
        const found = detectCircles(imageData, { count: this.dual ? 2 : 1 });
        if (!this.stage) return 0;

        if (!found.length) {
          if (!silent) {
            this.error = "Could not detect the lens circles — adjust them manually.";
          }
          return 0;
        }

        const factor = this.scale / scale;
        found.forEach((circle) => {
          const node = this.nodes[circle.region];
          if (!node) return;
          node.position({ x: circle.x * factor, y: circle.y * factor });
          node.radius(circle.r * factor);
          this.keepInside(node);
        });
        this.syncInfo();
        this.stage.batchDraw();
        return found.length;
      } finally {
        this.detecting = false;
      }
    },
    resetCircles() {
      if (!this.stage) return;
      const width = this.stage.width();
      const height = this.stage.height();
      const radius =
        (this.dual
          ? Math.min(width / 4, height / 2)
          : Math.min(width, height) / 2) * 0.9;
      const centers = this.dual
        ? [
            { x: width * 0.25, y: height / 2 },
            { x: width * 0.75, y: height / 2 },
          ]
        : [{ x: width / 2, y: height / 2 }];

      this.nodes.forEach((node, index) => {
        const center = centers[index] || centers[0];
        node.position({ x: center.x, y: center.y });
        node.radius(radius);
        this.keepInside(node);
      });
      this.syncInfo();
      this.stage.batchDraw();
    },
    setDual(value) {
      this.dual = value;
    },
    selectNode(node) {
      this.activeNode = node;
      this.transformer.nodes([node]);
    },
    clampPosition(pos, node) {
      const radius = node.radius();
      const width = this.stage?.width() ?? 0;
      const height = this.stage?.height() ?? 0;
      const axis = (value, max) =>
        radius * 2 >= max
          ? max / 2
          : Math.min(Math.max(value, radius), max - radius);
      return { x: axis(pos.x, width), y: axis(pos.y, height) };
    },
    keepInside(node) {
      const radius = node.radius();
      const width = this.stage.width();
      const height = this.stage.height();
      const axis = (value, max) =>
        radius * 2 >= max
          ? max / 2
          : Math.min(Math.max(value, radius), max - radius);
      node.position({ x: axis(node.x(), width), y: axis(node.y(), height) });
    },
    updateCircle(index, field, event) {
      const node = this.nodes[index];
      // Fields are in image pixels, the Konva stage is scaled to fit the page.
      const value = Number(event.target.value) * this.scale;
      if (!node || !Number.isFinite(value)) return;

      if (field === "r") {
        node.radius(Math.max(10, value));
      } else {
        const position = node.position();
        node.position({
          x: field === "cx" ? value : position.x,
          y: field === "cy" ? value : position.y,
        });
      }
      this.keepInside(node);
      this.syncInfo();
      this.stage.batchDraw();
    },
    syncInfo() {
      if (!this.nodes?.length) return;
      const scale = this.scale || 1;
      this.circleInfo = this.nodes.map((node) => {
        const cx = node.x() / scale;
        const cy = node.y() / scale;
        const radius = node.radius() / scale;
        return {
          cx,
          cy,
          r: radius,
          ...normalizeCircle(cx, cy, radius, this.imageWidth, this.imageHeight),
        };
      });
    },
    apply() {
      if (!this.imageReady) return;
      const count = this.dual ? 2 : 1;
      this.$emit("apply", {
        lensType: this.dual ? "dualfisheye" : "fisheye",
        circles: this.circleInfo
          .slice(0, count)
          .map(({ x, y, rx, ry }) => ({ x, y, rx, ry })),
      });
    },
    destroyStage() {
      this.stage?.destroy();
      this.stage = null;
      this.layer = null;
      this.nodes = [];
      this.transformer = null;
      this.activeNode = null;
    },
    revokeUrl() {
      if (!this.objectUrl) return;
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = "";
    },
  },
};
</script>
