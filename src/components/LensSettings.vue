<template>
  <div class="min-h-screen overflow-auto bg-slate-100 p-4 md:p-8">
    <div class="mx-auto max-w-5xl">
      <div class="mb-4 flex flex-wrap items-center gap-3">
        <h2 class="text-xl font-bold text-slate-800">Lens calibration</h2>

        <input
          type="file"
          accept="image/*"
          class="text-sm"
          @change="handleFileUpload"
        />

        <label class="flex items-center gap-2 text-sm text-slate-700">
          <input v-model="dual" type="checkbox" class="h-4 w-4" />
          Dual fisheye (two circles)
        </label>

        <div class="ml-auto flex gap-2">
          <button
            class="rounded bg-gray-300 px-4 py-2 text-sm font-bold text-gray-800 hover:bg-gray-400"
            @click="$emit('close')"
          >
            Cancel
          </button>
          <button
            class="rounded bg-blue-500 px-4 py-2 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-40"
            :disabled="!imageReady"
            @click="apply"
          >
            Apply
          </button>
        </div>
      </div>

      <p v-if="error" class="mb-3 text-sm text-red-600">{{ error }}</p>

      <div ref="stageContainer" class="overflow-hidden rounded bg-white shadow"></div>

      <p v-if="!imageReady" class="mt-4 text-sm text-slate-500">
        Choose a fisheye image to start. Drag a circle to move it, drag a corner
        to resize it.
      </p>

      <div v-else class="mt-4 grid gap-3 md:grid-cols-2">
        <div
          v-for="(circle, index) in visibleCircles"
          :key="index"
          class="rounded bg-white p-3 text-sm shadow"
        >
          <p class="font-semibold text-slate-800">Circle {{ index + 1 }}</p>
          <p class="text-slate-600">
            Center: {{ Math.round(circle.cx) }}, {{ Math.round(circle.cy) }} px
          </p>
          <p class="text-slate-600">
            Radius: {{ Math.round(circle.r) }} px
          </p>
          <p class="text-xs text-slate-500">
            Normalized: x={{ circle.x.toFixed(4) }}, y={{ circle.y.toFixed(4) }},
            rx={{ circle.rx.toFixed(4) }}, ry={{ circle.ry.toFixed(4) }}
          </p>
        </div>
      </div>

      <p v-if="imageReady" class="mt-3 text-xs text-slate-500">
        Image {{ imageWidth }}×{{ imageHeight }} px · displayed at
        {{ Math.round(scale * 100) }}%.
      </p>
    </div>
  </div>
</template>

<script>
import Konva from "konva";
import { normalizeCircle } from "@/lib/projection";

export default {
  name: "LensSettings",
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
  beforeUnmount() {
    this.destroyStage();
    this.revokeUrl();
  },
  methods: {
    handleFileUpload(event) {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (!file) return;

      if (!file.type.startsWith("image/")) {
        this.error = "Only image files are supported.";
        return;
      }

      this.error = "";
      this.revokeUrl();
      this.objectUrl = URL.createObjectURL(file);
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

    buildStage(image) {
      this.destroyStage();
      this.imageElement = image;

      const maxWidth = Math.min(1000, Math.max(window.innerWidth - 48, 320));
      const scale = maxWidth / this.imageWidth;
      const width = this.imageWidth * scale;
      const height = this.imageHeight * scale;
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
          stroke: i === 0 ? "#ef4444" : "#3b82f6",
          strokeWidth: 2,
          fill: "rgba(0, 0, 0, 0.05)",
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
        enabledAnchors: [
          "top-left",
          "top-right",
          "bottom-left",
          "bottom-right",
        ],
        borderStroke: "#64748b",
        anchorStroke: "#64748b",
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
        const radius =
          node.radius() * Math.max(node.scaleX(), node.scaleY());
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
      node.position({
        x: axis(node.x(), width),
        y: axis(node.y(), height),
      });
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
