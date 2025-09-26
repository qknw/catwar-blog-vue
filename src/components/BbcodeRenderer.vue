<template>
  <div class="parsed"><!-- content rendered via render function --></div>
</template>

<script>
import { h } from 'vue';
import { bbcodeToHtml } from '../parser/index.js';

export default {
  name: 'BbcodeRenderer',
  props: {
    source: { type: String, default: '' }
  },
  data() {
    return {
      containerEl: typeof document !== 'undefined' ? document.createElement('div') : null
    };
  },
  methods: {
    convertNode(node) {
      if (node.nodeType === 3) { // text
        return node.textContent;
      }
      if (node.nodeType !== 1) {
        return null;
      }
      const tag = node.tagName.toLowerCase();
      const attrs = {};
      for (const name of node.getAttributeNames()) {
        attrs[name] = node.getAttribute(name);
      }
      const children = Array.from(node.childNodes)
        .map((n) => this.convertNode(n))
        .filter((n) => n !== null);
      return h(tag, attrs, children);
    }
  },
  computed: {
    vnodes() {
      if (!this.containerEl) return [];
      const html = bbcodeToHtml(this.source || '');
      this.containerEl.innerHTML = html; // IDENTICAL HTML от исходного парсера
      return Array.from(this.containerEl.childNodes)
        .map((n) => this.convertNode(n))
        .filter((n) => n !== null);
    }
  },
  render() {
    return h('div', { class: 'parsed' }, this.vnodes);
  }
};
</script>
