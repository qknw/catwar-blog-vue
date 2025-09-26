<template>
  <div v-show="visible" id="preview-container" class="preview-area">
    <h3 id="preview-title">{{ title || 'Предпросмотр' }}</h3>
    <div id="preview-content" ref="contentRef" @click="handleClick">
      <div id="preview_div" style=""><BbcodeRenderer :source="bbcode" /></div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, watch, nextTick } from 'vue';
import BbcodeRenderer from './BbcodeRenderer.vue';

const props = defineProps({
  visible: { type: Boolean, default: false },
  title: { type: String, default: '' },
  bbcode: { type: String, default: '' }
});

const contentRef = ref(null);

const cssEscape = (value) => {
  if (window.CSS && typeof window.CSS.escape === 'function') {
    return window.CSS.escape(value);
  }
  return String(value).replace(/["\\]/g, '\\$&');
};

const applyTableColors = () => {
  const root = contentRef.value;
  if (!root) {
    return;
  }
  root.querySelectorAll('table[data-cell-color]').forEach((table) => {
    const color = table.dataset.cellColor;
    table.querySelectorAll('td').forEach((cell) => {
      cell.style.backgroundColor = color;
    });
  });
};

const findBlocksById = (id) => {
  if (!id) {
    return [];
  }
  const root = contentRef.value;
  if (!root) {
    return [];
  }
  const escapedId = cssEscape(id);
  const selector = `.blocks[data-id="${escapedId}"], .blocks[data-menu="${escapedId}"]`;
  return Array.from(root.querySelectorAll(selector));
};

const handleClick = (event) => {
  const root = contentRef.value;
  if (!root) {
    return;
  }
  const target = event.target.closest('a.headers');
  if (!target || !root.contains(target)) {
    return;
  }

  event.preventDefault();

  const targetId = (target.dataset.id || target.dataset.menu || '').trim();
  if (!targetId) {
    return;
  }

  const blocks = findBlocksById(targetId);
  if (blocks.length === 0) {
    return;
  }

  const shouldOpen = blocks.some((block) => block.style.display === 'none');
  blocks.forEach((block) => {
    block.style.display = shouldOpen ? '' : 'none';
  });

  if (shouldOpen) {
    const allBlocks = Array.from(root.querySelectorAll('.blocks'));
    allBlocks.forEach((block) => {
      if (!blocks.includes(block)) {
        block.style.display = 'none';
      }
    });
    const parentBlock = target.closest('.blocks');
    if (parentBlock && !blocks.includes(parentBlock)) {
      parentBlock.style.display = 'none';
    }
  }
};

const postProcess = () => {
  applyTableColors();
};

const refresh = () => {
  nextTick(() => {
    postProcess();
  });
};

onMounted(() => {
  if (props.visible && props.bbcode) {
    postProcess();
  }
});

watch(() => props.bbcode, () => {
  if (props.visible) {
    refresh();
  }
});

watch(() => props.visible, (visible) => {
  if (visible) {
    refresh();
  }
});
</script>
