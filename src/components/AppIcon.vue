<template>
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    :stroke-width="strokeWidth"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <path v-for="(d, index) in paths" :key="index" :d="d" />
  </svg>
</template>

<script>
const ICONS = {
  play: ["M8 5.5 18.5 12 8 18.5Z"],
  pause: ["M9 5v14", "M15 5v14"],
  volume: [
    "M11 5 6 9H3v6h3l5 4V5z",
    "M15.5 8.5a5 5 0 0 1 0 7",
    "M18.5 6a9 9 0 0 1 0 12",
  ],
  mute: ["M11 5 6 9H3v6h3l5 4V5z", "M16 9l6 6", "M22 9l-6 6"],
  expand: ["M8 3H3v5", "M16 3h5v5", "M8 21H3v-5", "M21 16v5h-5"],
  compress: ["M3 8h5V3", "M21 8h-5V3", "M3 16h5v5", "M21 16h-5v5"],
  reset: ["M3 12a9 9 0 1 0 2.6-6.3L3 8", "M3 3v5h5"],
  camera: [
    "M4 8h3l2-3h6l2 3h3v11H4z",
    "M12 16a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z",
  ],
  help: [
    "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z",
    "M9.5 9a2.5 2.5 0 1 1 4.2 1.8c-.9.7-1.7 1.2-1.7 2.7",
    "M12 17h.01",
  ],
  x: ["M6 6l12 12", "M18 6 6 18"],
  back: ["M15 18l-6-6 6-6"],
  upload: ["M12 16V4", "M7 9l5-5 5 5", "M4 20h16"],
  image: [
    "M4 4h16v16H4z",
    "M8 11a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z",
    "M4 17l5-5 4 4 3-3 4 4",
  ],
  video: ["M4 5h12v14H4z", "M16 10l4-3v10l-4-3"],
  live: [
    "M12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
    "M7.5 7.5a6 6 0 0 0 0 9",
    "M16.5 16.5a6 6 0 0 0 0-9",
    "M4.5 4.5a10 10 0 0 0 0 15",
    "M19.5 19.5a10 10 0 0 0 0-15",
  ],
  lens: [
    "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z",
    "M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
    "M12 3v2",
    "M12 19v2",
    "M3 12h2",
    "M19 12h2",
  ],
  sparkles: [
    "M12 3l1.7 4.6L18 9.3l-4.3 1.7L12 15.6l-1.7-4.6L6 9.3l4.3-1.7z",
    "M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z",
  ],
  check: ["M20 6 9 17l-5-5"],
  grid: ["M4 4h7v7H4z", "M13 4h7v7h-7z", "M4 13h7v7H4z", "M13 13h7v7h-7z"],
  sliders: ["M4 7h9", "M17 7h3", "M4 17h3", "M11 17h9", "M15 5v4", "M9 15v4"],
  trash: ["M4 7h16", "M9 7V4h6v3", "M6 7l1 13h10l1-13", "M10 11v6", "M14 11v6"],
};

export default {
  name: "AppIcon",
  props: {
    name: { type: String, required: true },
    size: { type: [Number, String], default: 18 },
    strokeWidth: { type: [Number, String], default: 1.8 },
  },
  computed: {
    paths() {
      return ICONS[this.name] || ICONS.help;
    },
  },
};
</script>
