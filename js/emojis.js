/**
 * Pure procedural Canvas 2D inline vector emojis & rich-text tokenizer.
 * 100% original vector drawing — zero third-party image assets.
 * Supports:
 *  - Original vector emoji tags: [闪电], [猫猫], [星星], [爱心], [汗], [音符], [开心], [问号], [感叹], [闪光]
 *  - Auto-upgrades bare ⚡ to crisp vector lightning
 *  - Inline color tags: [c=#5e5e5e]@提及[/c]
 *  - Standard Unicode emojis & surrogate pairs
 */
(function (global) {
  const EMOJI_DEFS = [
    {
      tag: '[闪电]',
      label: '闪电',
      draw(ctx, x, y, s) {
        ctx.save();
        ctx.translate(x + s * 0.5, y + s * 0.5);
        const r = s * 0.44;
        ctx.beginPath();
        ctx.moveTo(r * 0.14, -r * 0.95);
        ctx.lineTo(-r * 0.60, r * 0.08);
        ctx.lineTo(-r * 0.05, r * 0.08);
        ctx.lineTo(-r * 0.22, r * 0.96);
        ctx.lineTo(r * 0.60, -r * 0.14);
        ctx.lineTo(r * 0.06, -r * 0.14);
        ctx.closePath();
        const grad = ctx.createLinearGradient(0, -r, 0, r);
        grad.addColorStop(0, '#FFF166');
        grad.addColorStop(0.55, '#FFD028');
        grad.addColorStop(1, '#F59E0B');
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.lineWidth = Math.max(1.2, s * 0.068);
        ctx.strokeStyle = '#4A3410';
        ctx.lineJoin = 'round';
        ctx.stroke();
        ctx.restore();
      },
    },
    {
      tag: '[猫猫]',
      label: '猫猫',
      draw(ctx, x, y, s) {
        ctx.save();
        ctx.translate(x + s * 0.5, y + s * 0.52);
        const r = s * 0.40;
        ctx.fillStyle = '#F7C95C';
        ctx.strokeStyle = '#523B24';
        ctx.lineWidth = Math.max(1.2, s * 0.06);
        ctx.lineJoin = 'round';
        // Ears
        ctx.beginPath();
        ctx.moveTo(-r * 0.78, -r * 0.25);
        ctx.lineTo(-r * 0.88, -r * 0.96);
        ctx.lineTo(-r * 0.22, -r * 0.72);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(r * 0.78, -r * 0.25);
        ctx.lineTo(r * 0.88, -r * 0.96);
        ctx.lineTo(r * 0.22, -r * 0.72);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Face
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 0.92, r * 0.82, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#FFE08A';
        ctx.fill();
        ctx.stroke();
        // Blush
        ctx.fillStyle = 'rgba(255, 130, 145, 0.55)';
        ctx.beginPath();
        ctx.ellipse(-r * 0.5, r * 0.16, r * 0.18, r * 0.11, 0, 0, Math.PI * 2);
        ctx.ellipse(r * 0.5, r * 0.16, r * 0.18, r * 0.11, 0, 0, Math.PI * 2);
        ctx.fill();
        // Eyes
        ctx.fillStyle = '#3B2818';
        ctx.beginPath();
        ctx.arc(-r * 0.34, -r * 0.08, r * 0.13, 0, Math.PI * 2);
        ctx.arc(r * 0.34, -r * 0.08, r * 0.13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(-r * 0.38, -r * 0.13, r * 0.045, 0, Math.PI * 2);
        ctx.arc(r * 0.30, -r * 0.13, r * 0.045, 0, Math.PI * 2);
        ctx.fill();
        // Mouth
        ctx.beginPath();
        ctx.moveTo(-r * 0.24, r * 0.22);
        ctx.quadraticCurveTo(-r * 0.12, r * 0.36, 0, r * 0.22);
        ctx.quadraticCurveTo(r * 0.12, r * 0.36, r * 0.24, r * 0.22);
        ctx.stroke();
        ctx.restore();
      },
    },
    {
      tag: '[爱心]',
      label: '爱心',
      draw(ctx, x, y, s) {
        ctx.save();
        ctx.translate(x + s * 0.5, y + s * 0.54);
        const r = s * 0.38;
        ctx.beginPath();
        ctx.moveTo(0, r * 0.9);
        ctx.bezierCurveTo(-r * 1.15, r * 0.2, -r * 1.1, -r * 0.85, -r * 0.45, -r * 0.85);
        ctx.bezierCurveTo(-r * 0.12, -r * 0.85, 0, -r * 0.48, 0, -r * 0.42);
        ctx.bezierCurveTo(0, -r * 0.48, r * 0.12, -r * 0.85, r * 0.45, -r * 0.85);
        ctx.bezierCurveTo(r * 1.1, -r * 0.85, r * 1.15, r * 0.2, 0, r * 0.9);
        ctx.closePath();
        ctx.fillStyle = '#FF5D8F';
        ctx.fill();
        ctx.lineWidth = Math.max(1.2, s * 0.06);
        ctx.strokeStyle = '#6B1D39';
        ctx.lineJoin = 'round';
        ctx.stroke();
        ctx.restore();
      },
    },
    {
      tag: '[星星]',
      label: '星星',
      draw(ctx, x, y, s) {
        ctx.save();
        ctx.translate(x + s * 0.5, y + s * 0.52);
        const outer = s * 0.42;
        const inner = s * 0.19;
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const ang = -Math.PI / 2 + (i * Math.PI) / 5;
          const rad = i % 2 === 0 ? outer : inner;
          const px = Math.cos(ang) * rad;
          const py = Math.sin(ang) * rad;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = '#FFE047';
        ctx.fill();
        ctx.lineWidth = Math.max(1.2, s * 0.06);
        ctx.strokeStyle = '#5C4212';
        ctx.lineJoin = 'round';
        ctx.stroke();
        ctx.restore();
      },
    },
    {
      tag: '[开心]',
      label: '开心',
      draw(ctx, x, y, s) {
        ctx.save();
        ctx.translate(x + s * 0.5, y + s * 0.5);
        const r = s * 0.41;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fillStyle = '#FFE26A';
        ctx.fill();
        ctx.lineWidth = Math.max(1.2, s * 0.06);
        ctx.strokeStyle = '#523B14';
        ctx.stroke();
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(-r * 0.36, -r * 0.06, r * 0.16, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(r * 0.36, -r * 0.06, r * 0.16, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, r * 0.12, r * 0.36, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.fillStyle = '#FF7B7B';
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      },
    },
    {
      tag: '[汗]',
      label: '流汗',
      draw(ctx, x, y, s) {
        ctx.save();
        ctx.translate(x + s * 0.5, y + s * 0.52);
        const r = s * 0.38;
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.98);
        ctx.bezierCurveTo(r * 0.72, -r * 0.05, r * 0.82, r * 0.9, 0, r * 0.92);
        ctx.bezierCurveTo(-r * 0.82, r * 0.9, -r * 0.72, -r * 0.05, 0, -r * 0.98);
        ctx.closePath();
        const grad = ctx.createLinearGradient(0, -r, 0, r);
        grad.addColorStop(0, '#9AF4FF');
        grad.addColorStop(1, '#28C7E8');
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.lineWidth = Math.max(1.2, s * 0.06);
        ctx.strokeStyle = '#1B4F6B';
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.beginPath();
        ctx.ellipse(-r * 0.22, r * 0.22, r * 0.12, r * 0.24, -0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      },
    },
    {
      tag: '[音符]',
      label: '音符',
      draw(ctx, x, y, s) {
        ctx.save();
        ctx.translate(x + s * 0.5, y + s * 0.5);
        const r = s * 0.38;
        ctx.fillStyle = '#28DDD6';
        ctx.strokeStyle = '#144D52';
        ctx.lineWidth = Math.max(1.3, s * 0.07);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(-r * 0.28, r * 0.52);
        ctx.lineTo(-r * 0.28, -r * 0.68);
        ctx.lineTo(r * 0.65, -r * 0.88);
        ctx.lineTo(r * 0.65, r * 0.3);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(-r * 0.48, r * 0.56, r * 0.26, r * 0.19, -0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(r * 0.45, r * 0.34, r * 0.26, r * 0.19, -0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      },
    },
    {
      tag: '[闪光]',
      label: '闪光',
      draw(ctx, x, y, s) {
        ctx.save();
        ctx.translate(x + s * 0.5, y + s * 0.5);
        const r = s * 0.42;
        ctx.beginPath();
        ctx.moveTo(0, -r);
        ctx.quadraticCurveTo(r * 0.16, -r * 0.16, r, 0);
        ctx.quadraticCurveTo(r * 0.16, r * 0.16, 0, r);
        ctx.quadraticCurveTo(-r * 0.16, r * 0.16, -r, 0);
        ctx.quadraticCurveTo(-r * 0.16, -r * 0.16, 0, -r);
        ctx.closePath();
        ctx.fillStyle = '#5CF2EA';
        ctx.fill();
        ctx.lineWidth = Math.max(1.2, s * 0.055);
        ctx.strokeStyle = '#166166';
        ctx.stroke();
        ctx.restore();
      },
    },
    {
      tag: '[问号]',
      label: '问号',
      draw(ctx, x, y, s) {
        ctx.save();
        ctx.translate(x + s * 0.5, y + s * 0.5);
        ctx.font = `900 ${Math.round(s * 0.86)}px "SourceHanSansCN-Medium", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = Math.max(2, s * 0.11);
        ctx.strokeStyle = '#4B2818';
        ctx.lineJoin = 'round';
        ctx.strokeText('?', 0, s * 0.03);
        ctx.fillStyle = '#FF6B57';
        ctx.fillText('?', 0, s * 0.03);
        ctx.restore();
      },
    },
    {
      tag: '[感叹]',
      label: '感叹',
      draw(ctx, x, y, s) {
        ctx.save();
        ctx.translate(x + s * 0.5, y + s * 0.5);
        ctx.font = `900 ${Math.round(s * 0.86)}px "SourceHanSansCN-Medium", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = Math.max(2, s * 0.11);
        ctx.strokeStyle = '#4B1818';
        ctx.lineJoin = 'round';
        ctx.strokeText('!', 0, s * 0.03);
        ctx.fillStyle = '#FF4D5E';
        ctx.fillText('!', 0, s * 0.03);
        ctx.restore();
      },
    },
  ];

  const EMOJI_MAP = {};
  for (const def of EMOJI_DEFS) {
    EMOJI_MAP[def.tag] = def;
  }

  function tokenizeRichText(str, defaultColor) {
    const tokens = [];
    const text = String(str || '');
    const colorStack = [defaultColor || null];
    let i = 0;

    while (i < text.length) {
      const ch = text[i];
      const curColor = colorStack[colorStack.length - 1];

      if (ch === '\n') {
        tokens.push({ type: 'newline' });
        i++;
        continue;
      }

      if (ch === '[') {
        if (text.startsWith('[/c]', i)) {
          if (colorStack.length > 1) colorStack.pop();
          i += 4;
          continue;
        }
        const mColor = text.slice(i, i + 16).match(/^\[c=(#[0-9a-fA-F]{3,8})\]/);
        if (mColor) {
          colorStack.push(mColor[1]);
          i += mColor[0].length;
          continue;
        }
        const end = text.indexOf(']', i + 1);
        if (end !== -1 && end - i <= 8) {
          const tag = text.slice(i, end + 1);
          if (EMOJI_MAP[tag]) {
            tokens.push({ type: 'emoji', def: EMOJI_MAP[tag] });
            i = end + 1;
            continue;
          }
        }
      }

      if (ch === '⚡') {
        tokens.push({ type: 'emoji', def: EMOJI_MAP['[闪电]'] });
        i++;
        if (i < text.length && text.charCodeAt(i) === 0xfe0f) i++;
        continue;
      }

      const cp = text.codePointAt(i);
      let step = cp > 0xffff ? 2 : 1;
      while (i + step < text.length) {
        const nextCp = text.codePointAt(i + step);
        if (nextCp === 0xfe0f || nextCp === 0x200d) {
          step += nextCp > 0xffff ? 2 : 1;
          if (nextCp === 0x200d && i + step < text.length) {
            const afterZwj = text.codePointAt(i + step);
            step += afterZwj > 0xffff ? 2 : 1;
          }
        } else {
          break;
        }
      }
      tokens.push({ type: 'char', text: text.slice(i, i + step), color: curColor });
      i += step;
    }

    return tokens;
  }

  global.RICC_EMOJIS = {
    defs: EMOJI_DEFS,
    map: EMOJI_MAP,
    tokenize: tokenizeRichText,
  };
})(window);
