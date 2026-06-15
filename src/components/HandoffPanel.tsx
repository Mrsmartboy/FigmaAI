import React, { useState } from 'react';
import { useAppSelector } from '../store';
import { Code, Eye, FileCode, Check, Copy } from 'lucide-react';
import { CanvasElement } from '../types/canvas';

export default function HandoffPanel() {
  const { elements, selectedIds } = useAppSelector(state => state.canvas);
  const [activeTab, setActiveTab] = useState<'react' | 'css'>('react');
  const [copied, setCopied] = useState(false);

  const selectedElement = elements.find(el => selectedIds.includes(el.id));

  // Find children elements
  const getChildren = (parentId: string): CanvasElement[] => {
    return elements.filter(el => el.parentId === parentId);
  };

  // Maps element style details to CSS rules
  const generateCSSCode = (el: CanvasElement): string => {
    let styles: string[] = [];
    styles.push(`/* Styles for ${el.name} */`);
    styles.push(`.element-${el.id} {`);
    styles.push(`  width: ${el.width}px;`);
    styles.push(`  height: ${el.height}px;`);

    if (el.parentId) {
      styles.push(`  position: absolute;`);
      styles.push(`  left: ${el.x}px;`);
      styles.push(`  top: ${el.y}px;`);
    } else {
      styles.push(`  position: relative;`);
    }

    if (el.type !== 'text') {
      styles.push(`  background-color: ${el.fill};`);
      if (el.borderRadius) styles.push(`  border-radius: ${el.borderRadius}px;`);
      if (el.borderWidth && el.borderColor) {
        styles.push(`  border: ${el.borderWidth}px solid ${el.borderColor};`);
      }
    }

    if (el.type === 'text' || el.type === 'button' || el.type === 'input' || el.type === 'icon') {
      if (el.color) styles.push(`  color: ${el.color};`);
      if (el.fontSize) styles.push(`  font-size: ${el.fontSize}px;`);
      if (el.fontWeight) styles.push(`  font-weight: ${el.fontWeight};`);
      if (el.textAlign) styles.push(`  text-align: ${el.textAlign};`);
    }

    if (el.type === 'frame' && el.layoutMode && el.layoutMode !== 'none') {
      styles.push(`  display: flex;`);
      styles.push(`  flex-direction: ${el.layoutMode === 'horizontal' ? 'row' : 'column'};`);
      if (el.itemSpacing) styles.push(`  gap: ${el.itemSpacing}px;`);
      if (el.padding) styles.push(`  padding: ${el.padding}px;`);
    }

    styles.push(`}`);
    return styles.join('\n');
  };

  // Recursively maps canvas elements to Tailwind TSX components
  const generateReactTSX = (el: CanvasElement): string => {
    const children = getChildren(el.id);
    let classes: string[] = [];

    // Map properties to Tailwind utility classes
    if (el.type === 'frame') {
      classes.push('relative');
      if (el.layoutMode === 'horizontal') {
        classes.push('flex flex-row');
      } else if (el.layoutMode === 'vertical') {
        classes.push('flex flex-col');
      }
      classes.push(`overflow-hidden border`);
    } else {
      if (!el.parentId) {
        classes.push('relative');
      } else {
        classes.push('absolute');
      }
    }

    // Mapping background & border styling
    if (el.type === 'button') {
      classes.push('flex items-center justify-center font-semibold text-center select-none transition-all hover:brightness-110 active:scale-[0.98]');
    } else if (el.type === 'input') {
      classes.push('px-3.5 py-2 border outline-none text-left');
    } else if (el.type === 'card') {
      classes.push('shadow-sm border');
    }

    // Render JSX based on type
    const styleAttr: React.CSSProperties = {
      width: `${el.width}px`,
      height: `${el.height}px`,
      backgroundColor: el.type === 'text' ? 'transparent' : el.fill,
    };

    if (el.parentId) {
      styleAttr.left = `${el.x}px`;
      styleAttr.top = `${el.y}px`;
    }
    if (el.borderRadius) styleAttr.borderRadius = `${el.borderRadius}px`;
    if (el.borderWidth && el.borderColor) {
      styleAttr.borderWidth = `${el.borderWidth}px`;
      styleAttr.borderColor = el.borderColor;
      styleAttr.borderStyle = 'solid';
    }
    if (el.color) styleAttr.color = el.color;
    if (el.fontSize) styleAttr.fontSize = `${el.fontSize}px`;
    if (el.fontWeight) styleAttr.fontWeight = el.fontWeight;
    if (el.textAlign) styleAttr.textAlign = el.textAlign;
    if (el.opacity) styleAttr.opacity = el.opacity;

    // Convert CSS styles to clean JSX React attribute strings
    const styleString = JSON.stringify(styleAttr, null, 2)
      .replace(/"([^"]+)":/g, '$1:') // Clean JSON keys
      .replace(/"/g, "'") // Use single quotes
      .split('\n')
      .map(line => '    ' + line)
      .join('\n')
      .trim();

    const classNames = classes.join(' ');
    const cnString = classNames ? ` className="${classNames}"` : '';

    if (el.type === 'text') {
      const align = el.textAlign || 'left';
      return `<p${cnString} style={${styleString}}>\n  ${el.text || ''}\n</p>`;
    }

    if (el.type === 'button') {
      return `<button${cnString} style={${styleString}}>\n  ${el.text || 'Button'}\n</button>`;
    }

    if (el.type === 'input') {
      return `<input\n  type="text"${cnString}\n  placeholder="${el.text || ''}"\n  style={${styleString}}\n/>`;
    }

    if (el.type === 'image') {
      return `<img${cnString}\n  src="${el.imageUrl || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=600&q=80'}"\n  alt="${el.name}"\n  style={${styleString}}\n/>`;
    }

    if (el.type === 'icon') {
      return `<${el.iconName || 'FaRocket'}${cnString} style={${styleString}} />`;
    }

    // Container / Card or Frame with nested children
    let childrenJSX = '';
    if (children.length > 0) {
      childrenJSX = '\n' + children.map(child => {
        return generateReactTSX(child)
          .split('\n')
          .map(line => '  ' + line)
          .join('\n');
      }).join('\n') + '\n';
    }

    const tagName = el.type === 'frame' || el.type === 'card' || el.type === 'rectangle' ? 'div' : 'span';
    return `<${tagName}${cnString} style={${styleString}}>${childrenJSX || (el.text || '')}</${tagName}>`;
  };

  const collectIcons = (element: CanvasElement): string[] => {
    let icons: string[] = [];
    if (element.type === 'icon' && element.iconName) {
      icons.push(element.iconName);
    }
    const children = getChildren(element.id);
    children.forEach(child => {
      icons = [...icons, ...collectIcons(child)];
    });
    return Array.from(new Set(icons));
  };

  const getFullReactCode = (el: CanvasElement): string => {
    const jsxCode = generateReactTSX(el);
    const icons = collectIcons(el);
    const iconImport = icons.length > 0
      ? `import { ${icons.join(', ')} } from 'react-icons/fa';\n`
      : '';
    return `import React from 'react';
${iconImport}
export default function ExportedComponent() {
  return (
    ${jsxCode.split('\n').join('\n    ')}
  );
}`;
  };

  const getCodeString = (): string => {
    if (!selectedElement) return '';
    return activeTab === 'react'
      ? getFullReactCode(selectedElement)
      : generateCSSCode(selectedElement);
  };

  const handleCopy = () => {
    const code = getCodeString();
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!selectedElement) {
    return (
      <aside className="w-80 border-l border-slate-900 bg-slate-950 p-4 select-none text-xs text-slate-400 z-10 flex flex-col items-center justify-center gap-2">
        <Code className="w-8 h-8 text-slate-600 mb-2" />
        <span className="font-semibold text-slate-300">Developer Inspect Mode</span>
        <span className="text-[10px] text-center max-w-[200px] leading-relaxed">
          Select any frame or element on the canvas to inspect its React components and CSS stylesheet.
        </span>
      </aside>
    );
  }

  return (
    <aside className="w-80 border-l border-slate-900 bg-slate-950 flex flex-col h-full z-10 select-none overflow-hidden">
      {/* Tab select header */}
      <div className="flex border-b border-slate-900 bg-slate-950/60 items-center justify-between px-3">
        <div className="flex">
          <button
            onClick={() => setActiveTab('react')}
            className={`py-3 px-4 text-xs font-semibold tracking-wider flex items-center gap-1.5 transition-all ${
              activeTab === 'react' ? 'text-indigo-400 border-b-2 border-indigo-500' : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            <FileCode className="w-4 h-4" />
            React TSX
          </button>
          <button
            onClick={() => setActiveTab('css')}
            className={`py-3 px-4 text-xs font-semibold tracking-wider flex items-center gap-1.5 transition-all ${
              activeTab === 'css' ? 'text-indigo-400 border-b-2 border-indigo-500' : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            <Code className="w-4 h-4" />
            CSS Style
          </button>
        </div>

        <button
          onClick={handleCopy}
          className="p-1.5 rounded-lg border border-slate-800 hover:bg-slate-900 text-slate-400 hover:text-white transition-all flex items-center gap-1.5 text-[10px] font-semibold active:scale-95"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-400" />
              Copied!
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              Copy
            </>
          )}
        </button>
      </div>

      {/* Code Area */}
      <div className="flex-1 p-4 overflow-auto bg-dark-950/80 font-mono text-[11px] text-slate-300 leading-normal scrollbar-thin">
        <pre className="whitespace-pre">
          <code>{getCodeString()}</code>
        </pre>
      </div>

      {/* Footer Info */}
      <div className="p-3 border-t border-slate-900 bg-slate-950 text-[10px] text-slate-500 leading-relaxed">
        <Eye className="w-3.5 h-3.5 text-indigo-400 inline mr-1" />
        <strong>Pixel-Perfect Handoff</strong>: Coordinates are compiled relative to parent coordinates, making nested nodes drop-in ready for React applications.
      </div>
    </aside>
  );
}
