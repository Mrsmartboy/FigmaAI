import React from 'react';
import { useAppDispatch, useAppSelector } from '../store';
import { updateElement, pushHistory } from '../store/canvasSlice';
import {
  Maximize2,
  Type,
  Layout,
  Sliders,
  AlignLeft,
  AlignCenter,
  AlignRight,
  ChevronDown,
  Layers,
  Image as ImageIcon
} from 'lucide-react';

export default function RightSidebar() {
  const dispatch = useAppDispatch();
  const { elements, selectedIds } = useAppSelector(state => state.canvas);

  // Get currently selected element
  const selectedElement = elements.find(el => selectedIds.includes(el.id));

  const handlePropChange = (prop: string, val: any) => {
    if (!selectedElement || selectedElement.locked) return;
    dispatch(pushHistory()); // Save history checkpoint before mutation
    dispatch(updateElement({
      id: selectedElement.id,
      updates: { [prop]: val }
    }));
  };

  if (!selectedElement) {
    return (
      <aside className="w-64 border-l border-slate-900 bg-slate-950 p-4 select-none flex flex-col gap-6 text-xs text-slate-400 z-10">
        <div className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-2 border-b border-slate-900 pb-2">
          Canvas Properties
        </div>
        <div className="space-y-4">
          <div className="flex justify-between">
            <span>Grid Spacing</span>
            <span className="font-mono text-white">24px (Dots)</span>
          </div>
          <div className="flex justify-between">
            <span>Total Elements</span>
            <span className="font-mono text-white">{elements.length}</span>
          </div>
          <div className="flex justify-between">
            <span>Frames (Artboards)</span>
            <span className="font-mono text-white">
              {elements.filter(el => el.type === 'frame').length}
            </span>
          </div>
        </div>
        
        <div className="border-t border-slate-900 pt-4 mt-auto">
          <div className="bg-slate-900/40 border border-slate-900/60 rounded-xl p-3 text-[10px] leading-relaxed">
            <span className="font-semibold text-slate-300 block mb-1">Canvas Pro-Tip:</span>
            Press and hold <kbd className="bg-slate-800 text-slate-300 px-1 py-0.5 rounded font-mono text-[9px]">Spacebar</kbd> and drag mouse to pan around the canvas workspace. Scroll to zoom.
          </div>
        </div>
      </aside>
    );
  }

  const isText = selectedElement.type === 'text';
  const isFrame = selectedElement.type === 'frame';
  const isInput = selectedElement.type === 'input';
  const isButton = selectedElement.type === 'button';
  const isIcon = selectedElement.type === 'icon';
  const hasText = isText || isButton || isInput;
  const hasColor = hasText || isIcon;

  return (
    <aside className="w-64 border-l border-slate-900 bg-slate-950 flex flex-col h-full select-none z-10 overflow-y-auto">
      {/* Header */}
      <div className="p-4 border-b border-slate-900">
        <div className="text-[10px] uppercase font-bold text-indigo-400 tracking-wider mb-1">
          {selectedElement.type}
        </div>
        <input
          type="text"
          value={selectedElement.name}
          onChange={(e) => handlePropChange('name', e.target.value)}
          disabled={selectedElement.locked}
          className="bg-transparent border border-transparent hover:border-slate-800 focus:border-indigo-500 rounded px-1.5 py-0.5 text-sm font-semibold text-white focus:outline-none w-full truncate disabled:opacity-50"
        />
      </div>

      {selectedElement.locked && (
        <div className="mx-4 mt-4 p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl flex items-center gap-2 text-[10px] text-amber-300">
          <Layers className="w-3.5 h-3.5 text-amber-400 flex-shrink-0 animate-pulse" />
          <span>Layer is locked. Unlock it in the Layers panel to edit.</span>
        </div>
      )}

      {/* Properties Sections */}
      <fieldset disabled={selectedElement.locked} className="p-4 space-y-5 text-xs border-0">
        {/* Alignment & Layout */}
        <div className="space-y-3">
          <div className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">
            Layout Geometry
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] text-slate-500 block mb-1">X Position</label>
              <input
                type="number"
                value={Math.round(selectedElement.x)}
                onChange={(e) => handlePropChange('x', parseFloat(e.target.value) || 0)}
                className="bg-dark-950 border border-slate-900 rounded px-2 py-1 w-full text-white font-mono"
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-500 block mb-1">Y Position</label>
              <input
                type="number"
                value={Math.round(selectedElement.y)}
                onChange={(e) => handlePropChange('y', parseFloat(e.target.value) || 0)}
                className="bg-dark-950 border border-slate-900 rounded px-2 py-1 w-full text-white font-mono"
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-500 block mb-1">Width</label>
              <input
                type="number"
                value={Math.round(selectedElement.width)}
                onChange={(e) => handlePropChange('width', Math.max(1, parseFloat(e.target.value)) || 1)}
                className="bg-dark-950 border border-slate-900 rounded px-2 py-1 w-full text-white font-mono"
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-500 block mb-1">Height</label>
              <input
                type="number"
                value={Math.round(selectedElement.height)}
                onChange={(e) => handlePropChange('height', Math.max(1, parseFloat(e.target.value)) || 1)}
                className="bg-dark-950 border border-slate-900 rounded px-2 py-1 w-full text-white font-mono"
              />
            </div>
          </div>
        </div>

        {/* Fill & Stroke */}
        <div className="border-t border-slate-900 pt-4 space-y-3">
          <div className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">
            Fill & Outline
          </div>
          
          {selectedElement.type !== 'text' && (
            <div className="space-y-2.5">
              <div>
                <label className="text-[10px] text-slate-500 block mb-1">Fill Color</label>
                <div className="flex gap-2">
                  <input
                    type="color"
                    value={selectedElement.fill.startsWith('#') ? selectedElement.fill : '#ffffff'}
                    onChange={(e) => handlePropChange('fill', e.target.value)}
                    disabled={selectedElement.fill === 'transparent'}
                    className="w-7 h-7 rounded border border-slate-800 bg-transparent cursor-pointer disabled:opacity-40"
                  />
                  <input
                    type="text"
                    value={selectedElement.fill}
                    onChange={(e) => handlePropChange('fill', e.target.value)}
                    className="flex-1 bg-dark-950 border border-slate-900 rounded px-2 py-1 text-slate-300 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] text-slate-500 block mb-1">Corner Radius</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={selectedElement.borderRadius || 0}
                    onChange={(e) => handlePropChange('borderRadius', parseInt(e.target.value) || 0)}
                    className="bg-dark-950 border border-slate-900 rounded px-2 py-1 w-full text-white font-mono"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-500 block mb-1">Border Width</label>
                  <input
                    type="number"
                    min="0"
                    max="10"
                    value={selectedElement.borderWidth || 0}
                    onChange={(e) => handlePropChange('borderWidth', parseInt(e.target.value) || 0)}
                    className="bg-dark-950 border border-slate-900 rounded px-2 py-1 w-full text-white font-mono"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Text Color for texts and Icons */}
          {hasColor && (
            <div>
              <label className="text-[10px] text-slate-500 block mb-1">
                {isIcon ? 'Icon Color' : 'Text Color'}
              </label>
              <div className="flex gap-2">
                <input
                  type="color"
                  value={selectedElement.color?.startsWith('#') ? selectedElement.color : '#000000'}
                  onChange={(e) => handlePropChange('color', e.target.value)}
                  className="w-7 h-7 rounded border border-slate-800 bg-transparent cursor-pointer"
                />
                <input
                  type="text"
                  value={selectedElement.color || '#000000'}
                  onChange={(e) => handlePropChange('color', e.target.value)}
                  className="flex-1 bg-dark-950 border border-slate-900 rounded px-2 py-1 text-slate-300 font-mono"
                />
              </div>
            </div>
          )}
        </div>

        {/* Image Source & Presets */}
        {selectedElement.type === 'image' && (
          <div className="border-t border-slate-900 pt-4 space-y-3">
            <div className="text-[10px] uppercase font-bold text-slate-500 tracking-wider flex items-center gap-1.5">
              <ImageIcon className="w-3.5 h-3.5 text-indigo-400" />
              Image Asset Settings
            </div>
            
            <div className="space-y-2.5">
              <div>
                <label className="text-[10px] text-slate-500 block mb-1">Image URL</label>
                <input
                  type="text"
                  value={selectedElement.imageUrl || ''}
                  onChange={(e) => handlePropChange('imageUrl', e.target.value)}
                  className="bg-dark-950 border border-slate-900 rounded px-2.5 py-1.5 w-full text-slate-300 font-mono text-[11px] focus:outline-none focus:border-indigo-500"
                  placeholder="Paste an Unsplash or direct image URL..."
                />
              </div>

              <div>
                <label className="text-[10px] text-slate-500 block mb-1.5">Theme Presets</label>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    { label: '🖥️ Tech / SaaS', url: 'https://images.unsplash.com/photo-1551434678-e076c223a692?auto=format&fit=crop&w=600&q=80' },
                    { label: '👥 Team / Office', url: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=600&q=80' },
                    { label: '🌱 Nature / Calm', url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=600&q=80' },
                    { label: '🎨 Abstract Art', url: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=600&q=80' },
                    { label: '📈 Analytics', url: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=600&q=80' },
                    { label: '🛒 Product / Box', url: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=600&q=80' }
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => handlePropChange('imageUrl', preset.url)}
                      className={`py-1.5 px-2 bg-slate-900 border hover:border-indigo-500/50 rounded-lg text-slate-300 hover:text-white transition-all text-left text-[10px] font-semibold truncate ${
                        selectedElement.imageUrl === preset.url ? 'border-indigo-500 bg-indigo-650/10 text-white' : 'border-slate-800'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Icon Source & Presets */}
        {isIcon && (
          <div className="border-t border-slate-900 pt-4 space-y-3">
            <div className="text-[10px] uppercase font-bold text-slate-500 tracking-wider flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5 text-indigo-400" />
              Icon Asset Settings
            </div>
            
            <div className="space-y-2.5">
              <div>
                <label className="text-[10px] text-slate-500 block mb-1">Icon Name (FontAwesome)</label>
                <input
                  type="text"
                  value={selectedElement.iconName || 'FaRocket'}
                  onChange={(e) => handlePropChange('iconName', e.target.value)}
                  className="bg-dark-950 border border-slate-900 rounded px-2.5 py-1.5 w-full text-slate-300 font-mono text-[11px] focus:outline-none focus:border-indigo-500"
                  placeholder="e.g. FaRocket, FaHeart..."
                />
              </div>

              <div>
                <label className="text-[10px] text-slate-500 block mb-1.5">Icon Presets</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { label: '🚀 Rocket', name: 'FaRocket' },
                    { label: '❤️ Heart', name: 'FaHeart' },
                    { label: '⭐ Star', name: 'FaStar' },
                    { label: '⚙️ Gear', name: 'FaCog' },
                    { label: '👤 User', name: 'FaUser' },
                    { label: '🔍 Search', name: 'FaSearch' },
                    { label: '✔️ Check', name: 'FaCheck' },
                    { label: '🏠 Home', name: 'FaHome' },
                    { label: '✉️ Mail', name: 'FaEnvelope' },
                    { label: '📞 Phone', name: 'FaPhone' },
                    { label: '📍 Map', name: 'FaMapMarkerAlt' },
                    { label: '🌐 Globe', name: 'FaGlobe' }
                  ].map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() => handlePropChange('iconName', preset.name)}
                      className={`py-1.5 px-2 bg-slate-900 border hover:border-indigo-500/50 rounded-lg text-slate-300 hover:text-white transition-all text-center text-[10px] font-semibold truncate ${
                        selectedElement.iconName === preset.name ? 'border-indigo-500 bg-indigo-650/10 text-white' : 'border-slate-800'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Text Options */}
        {hasText && (
          <div className="border-t border-slate-900 pt-4 space-y-3">
            <div className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">
              Text Editing
            </div>
            
            <div className="space-y-2.5">
              <div>
                <label className="text-[10px] text-slate-500 block mb-1">Content</label>
                <textarea
                  value={selectedElement.text || ''}
                  onChange={(e) => handlePropChange('text', e.target.value)}
                  className="bg-dark-950 border border-slate-900 rounded px-2 py-1.5 w-full text-white resize-none h-16 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] text-slate-500 block mb-1">Font Size</label>
                  <input
                    type="number"
                    min="8"
                    max="120"
                    value={selectedElement.fontSize || 14}
                    onChange={(e) => handlePropChange('fontSize', parseInt(e.target.value) || 14)}
                    className="bg-dark-950 border border-slate-900 rounded px-2 py-1 w-full text-white font-mono"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-500 block mb-1">Weight</label>
                  <select
                    value={selectedElement.fontWeight || '400'}
                    onChange={(e) => handlePropChange('fontWeight', e.target.value)}
                    className="bg-dark-950 border border-slate-900 rounded px-2 py-1 w-full text-white"
                  >
                    <option value="300">Light</option>
                    <option value="400">Regular</option>
                    <option value="500">Medium</option>
                    <option value="600">Semi Bold</option>
                    <option value="700">Bold</option>
                  </select>
                </div>
              </div>

              {/* Text alignment options */}
              <div>
                <label className="text-[10px] text-slate-500 block mb-1">Alignment</label>
                <div className="flex border border-slate-900 rounded bg-dark-950 overflow-hidden">
                  <button
                    onClick={() => handlePropChange('textAlign', 'left')}
                    className={`flex-1 py-1 flex items-center justify-center ${selectedElement.textAlign === 'left' ? 'bg-indigo-600 text-white' : 'text-slate-400'}`}
                  >
                    <AlignLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handlePropChange('textAlign', 'center')}
                    className={`flex-1 py-1 flex items-center justify-center ${selectedElement.textAlign === 'center' ? 'bg-indigo-600 text-white' : 'text-slate-400'}`}
                  >
                    <AlignCenter className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handlePropChange('textAlign', 'right')}
                    className={`flex-1 py-1 flex items-center justify-center ${selectedElement.textAlign === 'right' ? 'bg-indigo-600 text-white' : 'text-slate-400'}`}
                  >
                    <AlignRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Auto Layout (Only for Frames) */}
        {isFrame && (
          <div className="border-t border-slate-900 pt-4 space-y-3">
            <div className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">
              Auto Layout (Flex)
            </div>
            
            <div className="space-y-2.5">
              <div>
                <label className="text-[10px] text-slate-500 block mb-1">Direction</label>
                <select
                  value={selectedElement.layoutMode || 'none'}
                  onChange={(e) => handlePropChange('layoutMode', e.target.value)}
                  className="w-full bg-dark-950 border border-slate-900 rounded px-2.5 py-1 text-white focus:outline-none"
                >
                  <option value="none">No Auto Layout (Absolute)</option>
                  <option value="horizontal">Horizontal (Row)</option>
                  <option value="vertical">Vertical (Column)</option>
                </select>
              </div>

              {selectedElement.layoutMode !== 'none' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] text-slate-500 block mb-1">Gap / Spacing</label>
                    <input
                      type="number"
                      min="0"
                      value={selectedElement.itemSpacing || 0}
                      onChange={(e) => handlePropChange('itemSpacing', parseInt(e.target.value) || 0)}
                      className="bg-dark-950 border border-slate-900 rounded px-2 py-1 w-full text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500 block mb-1">Padding</label>
                    <input
                      type="number"
                      min="0"
                      value={selectedElement.padding || 0}
                      onChange={(e) => handlePropChange('padding', parseInt(e.target.value) || 0)}
                      className="bg-dark-950 border border-slate-900 rounded px-2 py-1 w-full text-white font-mono"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </fieldset>
    </aside>
  );
}
