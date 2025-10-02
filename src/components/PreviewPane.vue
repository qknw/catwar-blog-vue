<template>
  <div v-show="visible" id="preview-container" class="preview-area">
    <h3 id="preview-title">{{ title || 'Предпросмотр' }}</h3>
    <div id="preview-content" ref="contentRef" @click="handleHeaderClick">
      <div id="preview_div" style=""><div class="parsed" v-html="html"></div></div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, watch, nextTick } from 'vue';
import $ from 'jquery';

const props = defineProps({
  visible: { type: Boolean, default: false },
  title: { type: String, default: '' },
  html: { type: String, default: '' }
});

const contentRef = ref(null);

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

const postProcess = () => {
  applyTableColors();
};


const refresh = () => {
  nextTick(() => {
    postProcess();
  });
};

onMounted(() => {
  if (props.visible && props.html) {
    postProcess();
  }
});

watch(() => props.html, () => {
  if (props.visible) {
    refresh();
  }
});

watch(() => props.visible, (visible) => {
  if (visible) {
    refresh();
  }
});

$(function() {
  $("body").on("click", "a.headers", function(e) {
    e.preventDefault();
    const id = $(this).data('id');
    const menuId = $(this).data('menu');
    const block = $((menuId === undefined) ? `.blocks[data-id="${id}"]` : `.blocks[data-menu="${menuId}"][data-id="${id}"]`);
    if (block.is(":visible")) {
      block.hide();
    } else {
      if (menuId !== undefined) {
        $(`.blocks[data-menu="${menuId}"]`).hide();
      }
      block.show();
    }
  });
});
</script>
