<template>
  <div class="toolbar">
    <button
      v-for="button in buttons"
      :key="button.label"
      type="button"
      :class="button.className"
      @click="handleClick(button)"
    >{{ button.label }}</button>
  </div>
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({
  buttons: {
    type: Array,
    required: true
  }
});

const emit = defineEmits(['command']);

const buttons = computed(() => props.buttons ?? []);

const handleClick = (button) => {
  emit('command', button);
};
</script>
