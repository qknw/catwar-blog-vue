<template>
  <div v-if="visible" class="modal-backdrop" @click.self="handleCancel">
    <div class="modal-dialog">
      <div class="modal-header">
        <h4 class="modal-title">{{ title }}</h4>
      </div>
      <div class="modal-body">
        <label class="modal-label" :for="inputId">{{ message }}</label>
        <input
          :id="inputId"
          ref="inputRef"
          class="modal-input"
          type="text"
          v-model="localValue"
          @keyup.enter="handleConfirm"
          @keyup.esc="handleCancel"
        />
      </div>
      <div class="modal-actions">
        <button type="button" class="modal-button primary" @click="handleConfirm">OK</button>
        <button type="button" class="modal-button" @click="handleCancel">Отмена</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, watch, onMounted } from 'vue';

const props = defineProps({
  visible: { type: Boolean, default: false },
  title: { type: String, default: 'Введите значение' },
  message: { type: String, default: '' },
  modelValue: { type: String, default: '' }
});

const emit = defineEmits(['update:modelValue', 'confirm', 'cancel']);

const inputRef = ref(null);
const localValue = ref(props.modelValue);

const inputId = `prompt-input-${Math.random().toString(36).slice(2)}`;

watch(() => props.modelValue, (value) => {
  localValue.value = value;
});

watch(localValue, (value) => {
  emit('update:modelValue', value);
});

const focusInput = () => {
  requestAnimationFrame(() => {
    inputRef.value?.focus();
    if (inputRef.value) {
      inputRef.value.select();
    }
  });
};

watch(() => props.visible, (visible) => {
  if (visible) {
    focusInput();
  }
});

onMounted(() => {
  if (props.visible) {
    focusInput();
  }
});

const handleConfirm = () => {
  emit('confirm');
};

const handleCancel = () => {
  emit('cancel');
};
</script>
