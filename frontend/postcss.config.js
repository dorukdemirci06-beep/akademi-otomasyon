import tailwindcss from '@tailwindcss/postcss';
import autoprefixer from 'autoprefixer';

// Custom PostCSS plugin for cross-browser compatibility (macOS 10.13 Safari 13 / Chrome 80+)
// and full rem-based adaptive scaling
const adaptiveAndLegacyCompatPlugin = () => {
  return {
    postcssPlugin: 'adaptive-and-legacy-compat',
    OnceExit(root) {
      // 1. Unwrap @layer rules so Safari < 15.4 and Chrome < 99 apply all styles (theme vars, base, utilities)
      root.walkAtRules('layer', (rule) => {
        if (rule.nodes && rule.nodes.length > 0) {
          rule.replaceWith(rule.nodes);
        } else {
          rule.remove();
        }
      });

      const scalableProps = new Set([
        'font-size',
        'height',
        'min-height',
        'max-height',
        'width',
        'min-width',
        'max-width',
        'padding',
        'padding-top',
        'padding-bottom',
        'padding-left',
        'padding-right',
        'padding-inline',
        'padding-block',
        'margin',
        'margin-top',
        'margin-bottom',
        'margin-left',
        'margin-right',
        'gap',
        'border-radius'
      ]);

      root.walkDecls((decl) => {
        // 2. Remove color-mix() overrides when a fallback declaration already exists in the same rule
        if (decl.value && decl.value.includes('color-mix(')) {
          const parent = decl.parent;
          if (parent && parent.nodes) {
            const hasFallback = parent.nodes.some(
              (n) => n !== decl && n.type === 'decl' && n.prop === decl.prop && !n.value.includes('color-mix(')
            );
            if (hasFallback) {
              decl.remove();
              return;
            }
          }
        }

        // 3. Convert arbitrary px sizes (e.g. 10px, 11px, 38px, 40px, 42px) on scalable properties to rem
        if (scalableProps.has(decl.prop) && decl.value && /^\d+(\.\d+)?px$/.test(decl.value.trim())) {
          const pxVal = parseFloat(decl.value.trim());
          if (pxVal >= 6 && pxVal <= 1200) {
            const remVal = Number((pxVal / 16).toFixed(4));
            decl.value = `${remVal}rem`;
          }
        }

        // 4. Convert logical properties (padding-inline, padding-block, margin-inline, margin-block, inset, inset-inline, inset-block)
        // for Safari 13.1 (macOS 10.13) and older browsers
        if (decl.prop === 'padding-inline') {
          decl.cloneBefore({ prop: 'padding-left', value: decl.value });
          decl.cloneBefore({ prop: 'padding-right', value: decl.value });
        } else if (decl.prop === 'padding-block') {
          decl.cloneBefore({ prop: 'padding-top', value: decl.value });
          decl.cloneBefore({ prop: 'padding-bottom', value: decl.value });
        } else if (decl.prop === 'margin-inline') {
          decl.cloneBefore({ prop: 'margin-left', value: decl.value });
          decl.cloneBefore({ prop: 'margin-right', value: decl.value });
        } else if (decl.prop === 'margin-block') {
          decl.cloneBefore({ prop: 'margin-top', value: decl.value });
          decl.cloneBefore({ prop: 'margin-bottom', value: decl.value });
        } else if (decl.prop === 'inset-inline') {
          decl.cloneBefore({ prop: 'left', value: decl.value });
          decl.cloneBefore({ prop: 'right', value: decl.value });
        } else if (decl.prop === 'inset-block') {
          decl.cloneBefore({ prop: 'top', value: decl.value });
          decl.cloneBefore({ prop: 'bottom', value: decl.value });
        } else if (decl.prop === 'inset') {
          decl.cloneBefore({ prop: 'top', value: decl.value });
          decl.cloneBefore({ prop: 'right', value: decl.value });
          decl.cloneBefore({ prop: 'bottom', value: decl.value });
          decl.cloneBefore({ prop: 'left', value: decl.value });
        }
      });
    }
  };
};
adaptiveAndLegacyCompatPlugin.postcss = true;

export default {
  plugins: [
    tailwindcss(),
    autoprefixer(),
    adaptiveAndLegacyCompatPlugin()
  ],
};
