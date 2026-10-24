<template>
  <div class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
    <div class="w-full max-w-md rounded bg-white p-8 shadow-lg">
      <h2 class="mb-4 text-xl font-bold">Viewer settings</h2>
      <form class="space-y-3" @submit.prevent="submitForm">
        <label class="block text-sm">
          <span class="mb-1 block font-medium">Lens type</span>
          <select
            v-model="lensType"
            class="w-full rounded border border-gray-300 p-2"
          >
            <option disabled value="">Select a lens type</option>
            <option
              v-for="option in lensTypeOptions"
              :key="option.value"
              :value="option.value"
            >
              {{ option.label }}
            </option>
          </select>
        </label>

        <label class="block text-sm">
          <span class="mb-1 block font-medium">Media type</span>
          <select
            v-model="mediaType"
            class="w-full rounded border border-gray-300 p-2"
          >
            <option disabled value="">Select a media type</option>
            <option
              v-for="option in mediaTypeOptions"
              :key="option.value"
              :value="option.value"
            >
              {{ option.label }}
            </option>
          </select>
        </label>

        <label class="block text-sm">
          <span class="mb-1 block font-medium">Media URL</span>
          <input
            v-model.trim="mediaSource"
            type="text"
            placeholder="https://… (or choose a file below)"
            class="w-full rounded border border-gray-300 p-2"
          />
        </label>

        <label class="block text-sm">
          <span class="mb-1 block font-medium">
            Or choose a file from your computer
          </span>
          <input
            type="file"
            accept="image/*,video/*"
            class="block w-full text-sm"
            @change="handleFile"
          />
        </label>

        <p v-if="fileName" class="text-xs text-slate-500">
          Selected: {{ fileName }}
        </p>
        <p v-if="showErrors" class="text-xs text-red-500">
          Please select the lens type, media type, and a media source.
        </p>

        <div class="flex justify-center gap-4 pt-2">
          <button
            type="button"
            class="w-40 rounded bg-gray-300 px-4 py-2 font-bold text-gray-800 hover:bg-gray-400"
            @click="cancel"
          >
            Cancel
          </button>
          <button
            type="submit"
            class="w-40 rounded bg-blue-500 px-4 py-2 font-bold text-white hover:bg-blue-700"
          >
            Start
          </button>
        </div>
      </form>
    </div>
  </div>
</template>

<script>
export default {
  name: "ViewerSettingsPopup",
  emits: ["confirm", "cancel"],
  data() {
    return {
      mediaSource: "",
      lensType: "",
      mediaType: "",
      fileName: "",
      objectUrl: "",
      lensTypeOptions: [
        { label: "Equirectangular (360°)", value: "equirectangular" },
        { label: "Fisheye", value: "fisheye" },
        { label: "Dual fisheye", value: "dualfisheye" },
      ],
      mediaTypeOptions: [
        { label: "Image", value: "image" },
        { label: "Live stream (HLS)", value: "live" },
        { label: "Video", value: "video" },
      ],
      showErrors: false,
    };
  },
  beforeUnmount() {
    this.revokeUrl();
  },
  methods: {
    handleFile(event) {
      const file = event.target.files?.[0];
      if (!file) return;

      this.revokeUrl();
      this.objectUrl = URL.createObjectURL(file);
      this.mediaSource = this.objectUrl;
      this.fileName = file.name;
      this.mediaType = file.type.startsWith("video/") ? "video" : "image";
    },

    submitForm() {
      if (!this.mediaSource || !this.lensType || !this.mediaType) {
        this.showErrors = true;
        return;
      }

      this.showErrors = false;
      if (this.objectUrl && this.mediaSource !== this.objectUrl) {
        this.revokeUrl();
      }
      // Hand ownership of the object URL to App: do not revoke it on unmount.
      this.objectUrl = "";
      this.$emit("confirm", {
        mediaSource: this.mediaSource,
        lensType: this.lensType,
        mediaType: this.mediaType,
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
  },
};
</script>
