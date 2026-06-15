import React, { useState } from 'react';
import { useAppDispatch, useAppSelector } from '../store';
import {
  setSelectedIds,
  addElement,
  deleteSelected,
  selectBrandKit,
  updateBrandKitTokens,
  updateElement
} from '../store/canvasSlice';
import {
  Layers,
  Palette,
  Layout,
  Square,
  Circle as CircleIcon,
  Type,
  Trash2,
  Lock,
  Unlock,
  Eye,
  EyeOff,
  Component,
  Sliders,
  Sparkles,
  Image as ImageIcon
} from 'lucide-react';
import { CanvasElement } from '../types/canvas';
import { MODEL_NAME } from '../utils/aiGenerator';

export default function LeftSidebar() {
  const dispatch = useAppDispatch();
  const { elements, selectedIds, brandKit, brandKits } = useAppSelector(state => state.canvas);
  const [activeTab, setActiveTab] = useState<'layers' | 'assets' | 'brandkit'>('layers');

  // Find the root page frame (the one with no parentId)
  const pageRoot = elements.find(el => !el.parentId && el.type === 'frame');
  const pageRootId = pageRoot?.id;

  const getSectionOfElement = (elId: string): CanvasElement | null => {
    let current = elements.find(e => e.id === elId);
    while (current && current.parentId) {
      if (current.parentId === pageRootId) {
        return current;
      }
      current = elements.find(p => p.id === current!.parentId);
    }
    return null;
  };

  const activeSection = selectedIds.length === 1 
    ? getSectionOfElement(selectedIds[0])
    : null;

  // Filter elements to display in outline
  const displayedElements = activeSection
    ? [activeSection]
    : elements.filter(el => el.parentId === pageRootId || (!el.parentId && el.id !== pageRootId));

  const getChildren = (parentId: string) => {
    return elements.filter(el => el.parentId === parentId);
  };

  const handleSelectElement = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (e.shiftKey) {
      // Toggle select for multi-select
      if (selectedIds.includes(id)) {
        dispatch(setSelectedIds(selectedIds.filter(x => x !== id)));
      } else {
        dispatch(setSelectedIds([...selectedIds, id]));
      }
    } else {
      dispatch(setSelectedIds([id]));
    }
  };

  // Asset creation helpers
  const createNewElement = (type: CanvasElement['type']) => {
    const id = `${type}-${Math.random().toString(36).substr(2, 9)}`;
    let newEl: CanvasElement = {
      id,
      type,
      name: `${type.charAt(0).toUpperCase() + type.slice(1)} Element`,
      x: 100 + Math.random() * 80,
      y: 100 + Math.random() * 80,
      width: type === 'frame' ? 400 : type === 'text' ? 200 : type === 'image' ? 240 : type === 'icon' ? 40 : 120,
      height: type === 'frame' ? 300 : type === 'text' ? 40 : type === 'image' ? 160 : type === 'icon' ? 40 : 48,
      fill: type === 'frame' ? '#ffffff' : type === 'button' ? brandKit.primaryColor : (type === 'image' || type === 'icon') ? 'transparent' : '#cbd5e1',
      borderRadius: type === 'frame' ? 8 : (type === 'button' || type === 'input' || type === 'image' || type === 'icon') ? brandKit.borderRadius : 0
    };

    if (type === 'text') {
      newEl.text = 'Double click to edit text';
      newEl.fill = 'transparent';
      newEl.color = brandKit.textColor;
      newEl.fontSize = 14;
      newEl.fontWeight = '500';
    } else if (type === 'button') {
      newEl.text = 'Click Me';
      newEl.color = '#ffffff';
      newEl.fontSize = 13;
      newEl.fontWeight = '600';
      newEl.textAlign = 'center';
    } else if (type === 'input') {
      newEl.text = 'Enter input value...';
      newEl.fill = brandKit.cardColor;
      newEl.color = brandKit.id === 'sleek-dark' ? '#94a3b8' : '#475569';
      newEl.borderWidth = 1;
      newEl.borderColor = brandKit.id === 'sleek-dark' ? '#334155' : '#cbd5e1';
    } else if (type === 'card') {
      newEl.fill = brandKit.cardColor;
      newEl.borderWidth = 1;
      newEl.borderColor = brandKit.id === 'sleek-dark' ? '#334155' : '#e2e8f0';
    } else if (type === 'frame') {
      newEl.fill = brandKit.backgroundColor;
      newEl.borderWidth = 1;
      newEl.borderColor = brandKit.primaryColor;
    } else if (type === 'image') {
      newEl.imageUrl = 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=600&q=80';
    } else if (type === 'icon') {
      newEl.iconName = 'FaRocket';
      newEl.color = brandKit.primaryColor;
    }

    // If a frame is currently selected, add the element inside the frame
    if (selectedIds.length === 1) {
      const parent = elements.find(el => el.id === selectedIds[0]);
      if (parent && parent.type === 'frame') {
        newEl.parentId = parent.id;
        newEl.x = 20; // Nest offset
        newEl.y = 20;
      }
    }

    dispatch(addElement(newEl));
  };

  return (
    <aside className="w-64 border-r border-slate-900 bg-slate-950 flex flex-col h-full z-10">
      {/* Sidebar Tabs */}
      <div className="flex border-b border-slate-900">
        <button
          onClick={() => setActiveTab('layers')}
          className={`flex-1 py-3 text-xs font-semibold tracking-wider flex flex-col items-center gap-1 transition-all ${
            activeTab === 'layers' ? 'text-indigo-400 border-b-2 border-indigo-500 bg-slate-900/40' : 'text-slate-500 hover:text-slate-300'
          }`}
        >
          <Layers className="w-4 h-4" />
          Layers
        </button>
        <button
          onClick={() => setActiveTab('assets')}
          className={`flex-1 py-3 text-xs font-semibold tracking-wider flex flex-col items-center gap-1 transition-all ${
            activeTab === 'assets' ? 'text-indigo-400 border-b-2 border-indigo-500 bg-slate-900/40' : 'text-slate-500 hover:text-slate-300'
          }`}
        >
          <Component className="w-4 h-4" />
          Components
        </button>
        <button
          onClick={() => setActiveTab('brandkit')}
          className={`flex-1 py-3 text-xs font-semibold tracking-wider flex flex-col items-center gap-1 transition-all ${
            activeTab === 'brandkit' ? 'text-indigo-400 border-b-2 border-indigo-500 bg-slate-900/40' : 'text-slate-500 hover:text-slate-300'
          }`}
        >
          <Palette className="w-4 h-4" />
          Brand Kit
        </button>
      </div>

      {/* Tab Contents */}
      <div className="flex-1 overflow-y-auto p-4 select-none">
        {activeTab === 'layers' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Document Outline</span>
              {selectedIds.length > 0 && (
                <button
                  onClick={() => dispatch(deleteSelected())}
                  className="p-1 hover:bg-red-500/10 rounded text-slate-500 hover:text-red-400 transition-colors"
                  title="Delete Selection"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>

            {elements.length === 0 ? (
              <div className="text-xs text-slate-500 italic py-4 text-center">No layers on canvas</div>
            ) : (
              <div className="space-y-3">
                {activeSection && (
                  <div className="flex items-center justify-between bg-indigo-950/40 border border-indigo-900/60 rounded-xl px-3 py-2 text-xs text-indigo-300">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-pulse flex-shrink-0" />
                      <span className="truncate">Focus: <strong className="text-white font-semibold">{activeSection.name}</strong></span>
                    </div>
                    <button
                      onClick={() => dispatch(setSelectedIds([]))}
                      className="text-[10px] text-indigo-400 hover:text-indigo-200 transition-colors uppercase tracking-wider font-bold shrink-0 ml-2"
                    >
                      Show All
                    </button>
                  </div>
                )}

                <div className="space-y-1">
                  {displayedElements.map((el: CanvasElement) => {
                    const isSelected = selectedIds.includes(el.id);
                    const children = getChildren(el.id);
                    const isFrame = el.type === 'frame';

                    return (
                      <div key={el.id} className="space-y-1">
                        <div
                          onClick={(e) => handleSelectElement(el.id, e)}
                          className={`group flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
                            isSelected ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:bg-slate-900'
                          }`}
                        >
                          <div className="flex items-center gap-2 overflow-hidden mr-2">
                            {isFrame ? (
                              <Layout className={`w-3.5 h-3.5 flex-shrink-0 ${isSelected ? 'text-white' : 'text-indigo-400'}`} />
                            ) : el.type === 'ellipse' ? (
                              <CircleIcon className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                            ) : el.type === 'text' ? (
                              <Type className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                            ) : el.type === 'image' ? (
                              <ImageIcon className="w-3.5 h-3.5 text-indigo-400/80 flex-shrink-0" />
                            ) : el.type === 'icon' ? (
                              <Sparkles className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" />
                            ) : (
                              <Square className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                            )}
                            <span className="truncate font-medium">{el.name}</span>
                          </div>

                          <div className="flex items-center gap-1 flex-shrink-0">
                            {/* Lock Toggle */}
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                dispatch(updateElement({ id: el.id, updates: { locked: !el.locked } }));
                              }}
                              className={`p-0.5 rounded hover:bg-white/10 transition-colors ${
                                el.locked ? 'text-amber-500 block' : 'text-slate-400 opacity-0 group-hover:opacity-100 focus:opacity-100'
                              }`}
                              title={el.locked ? "Unlock Element" : "Lock Element"}
                            >
                              {el.locked ? (
                                <Lock className="w-3.5 h-3.5" />
                              ) : (
                                <Unlock className="w-3.5 h-3.5" />
                              )}
                            </button>

                            {/* Visibility Toggle */}
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                dispatch(updateElement({ id: el.id, updates: { hidden: !el.hidden } }));
                              }}
                              className={`p-0.5 rounded hover:bg-white/10 transition-colors ${
                                el.hidden ? 'text-slate-500 block' : 'text-slate-400 opacity-0 group-hover:opacity-100 focus:opacity-100'
                              }`}
                              title={el.hidden ? "Show Element" : "Hide Element"}
                            >
                              {el.hidden ? (
                                <EyeOff className="w-3.5 h-3.5" />
                              ) : (
                                <Eye className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </div>

                        {/* Nested Children (if Frame) */}
                        {isFrame && children.length > 0 && (
                          <div className="pl-4 border-l border-slate-900 ml-4 space-y-1">
                            {children.map((child: CanvasElement) => {
                              const isChildSelected = selectedIds.includes(child.id);
                              return (
                                <div
                                  key={child.id}
                                  onClick={(e) => handleSelectElement(child.id, e)}
                                  className={`group flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
                                    isChildSelected ? 'bg-indigo-600/70 text-white' : 'text-slate-400 hover:bg-slate-900'
                                  }`}
                                >
                                  <div className="flex items-center gap-2 overflow-hidden mr-2">
                                    {child.type === 'ellipse' ? (
                                      <CircleIcon className="w-3.5 h-3.5 opacity-60 flex-shrink-0" />
                                    ) : child.type === 'text' ? (
                                      <Type className="w-3.5 h-3.5 opacity-60 flex-shrink-0" />
                                    ) : child.type === 'image' ? (
                                      <ImageIcon className="w-3.5 h-3.5 opacity-60 text-indigo-400/80 flex-shrink-0" />
                                    ) : child.type === 'icon' ? (
                                      <Sparkles className="w-3.5 h-3.5 opacity-60 text-amber-400/80 flex-shrink-0" />
                                    ) : (
                                      <Square className="w-3.5 h-3.5 opacity-60 flex-shrink-0" />
                                    )}
                                    <span className="truncate">{child.name}</span>
                                  </div>

                                  <div className="flex items-center gap-1 flex-shrink-0">
                                    {/* Lock Toggle */}
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        dispatch(updateElement({ id: child.id, updates: { locked: !child.locked } }));
                                      }}
                                      className={`p-0.5 rounded hover:bg-white/10 transition-colors ${
                                        child.locked ? 'text-amber-500 block' : 'text-slate-400 opacity-0 group-hover:opacity-100 focus:opacity-100'
                                      }`}
                                      title={child.locked ? "Unlock Element" : "Lock Element"}
                                    >
                                      {child.locked ? (
                                        <Lock className="w-3.5 h-3.5" />
                                      ) : (
                                        <Unlock className="w-3.5 h-3.5" />
                                      )}
                                    </button>

                                    {/* Visibility Toggle */}
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        dispatch(updateElement({ id: child.id, updates: { hidden: !child.hidden } }));
                                      }}
                                      className={`p-0.5 rounded hover:bg-white/10 transition-colors ${
                                        child.hidden ? 'text-slate-500 block' : 'text-slate-400 opacity-0 group-hover:opacity-100 focus:opacity-100'
                                      }`}
                                      title={child.hidden ? "Show Element" : "Hide Element"}
                                    >
                                      {child.hidden ? (
                                        <EyeOff className="w-3.5 h-3.5" />
                                      ) : (
                                        <Eye className="w-3.5 h-3.5" />
                                      )}
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

          </div>
        )}

        {activeTab === 'assets' && (
          <div className="space-y-6">
            <div>
              <span className="text-xs font-bold text-slate-400 uppercase tracking-widest block mb-3">Base Layouts</span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => createNewElement('frame')}
                  className="flex flex-col items-center gap-2 p-3 bg-slate-900/60 border border-slate-900 hover:border-indigo-500/30 rounded-xl text-slate-300 hover:text-white transition-all text-center text-[10px] font-semibold"
                >
                  <Layout className="w-4 h-4 text-indigo-400" />
                  Frame / Board
                </button>
                <button
                  onClick={() => createNewElement('card')}
                  className="flex flex-col items-center gap-2 p-3 bg-slate-900/60 border border-slate-900 hover:border-indigo-500/30 rounded-xl text-slate-300 hover:text-white transition-all text-center text-[10px] font-semibold"
                >
                  <Square className="w-4 h-4 text-indigo-400" />
                  Card Container
                </button>
              </div>
            </div>

            <div>
              <span className="text-xs font-bold text-slate-400 uppercase tracking-widest block mb-3">Basic Shapes</span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => createNewElement('rectangle')}
                  className="flex flex-col items-center gap-2 p-3 bg-slate-900/60 border border-slate-900 hover:border-indigo-500/30 rounded-xl text-slate-300 hover:text-white transition-all text-center text-[10px] font-semibold"
                >
                  <Square className="w-4 h-4 text-slate-400" />
                  Rectangle
                </button>
                <button
                  onClick={() => createNewElement('ellipse')}
                  className="flex flex-col items-center gap-2 p-3 bg-slate-900/60 border border-slate-900 hover:border-indigo-500/30 rounded-xl text-slate-300 hover:text-white transition-all text-center text-[10px] font-semibold"
                >
                  <CircleIcon className="w-4 h-4 text-slate-400" />
                  Circle
                </button>
              </div>
            </div>

            <div>
              <span className="text-xs font-bold text-slate-400 uppercase tracking-widest block mb-3">UI Components</span>
              <div className="space-y-2">
                <button
                  onClick={() => createNewElement('button')}
                  className="w-full flex items-center gap-3 p-2.5 bg-slate-900/60 border border-slate-900 hover:border-indigo-500/30 rounded-xl text-slate-300 hover:text-white transition-all text-left text-xs font-semibold"
                >
                  <div className="w-7 h-7 rounded-lg bg-indigo-500/10 flex items-center justify-center text-indigo-400">
                    <Square className="w-4 h-4 fill-indigo-400/20" />
                  </div>
                  Button Component
                </button>

                <button
                  onClick={() => createNewElement('input')}
                  className="w-full flex items-center gap-3 p-2.5 bg-slate-900/60 border border-slate-900 hover:border-indigo-500/30 rounded-xl text-slate-300 hover:text-white transition-all text-left text-xs font-semibold"
                >
                  <div className="w-7 h-7 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-400">
                    <Type className="w-4 h-4" />
                  </div>
                  Text Input Field
                </button>

                <button
                  onClick={() => createNewElement('text')}
                  className="w-full flex items-center gap-3 p-2.5 bg-slate-900/60 border border-slate-900 hover:border-indigo-500/30 rounded-xl text-slate-300 hover:text-white transition-all text-left text-xs font-semibold"
                >
                  <div className="w-7 h-7 rounded-lg bg-amber-500/10 flex items-center justify-center text-amber-400">
                    <Type className="w-4 h-4" />
                  </div>
                  Rich Text Block
                </button>

                <button
                  onClick={() => createNewElement('image')}
                  className="w-full flex items-center gap-3 p-2.5 bg-slate-900/60 border border-slate-900 hover:border-indigo-500/30 rounded-xl text-slate-300 hover:text-white transition-all text-left text-xs font-semibold"
                >
                  <div className="w-7 h-7 rounded-lg bg-blue-500/10 flex items-center justify-center text-blue-400">
                    <ImageIcon className="w-4 h-4" />
                  </div>
                  Image / Illustration
                </button>

                <button
                  onClick={() => createNewElement('icon')}
                  className="w-full flex items-center gap-3 p-2.5 bg-slate-900/60 border border-slate-900 hover:border-indigo-500/30 rounded-xl text-slate-300 hover:text-white transition-all text-left text-xs font-semibold"
                >
                  <div className="w-7 h-7 rounded-lg bg-amber-500/10 flex items-center justify-center text-amber-400">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  Icon / Logo
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'brandkit' && (
          <div className="space-y-6">
            <div>
              <span className="text-xs font-bold text-slate-400 uppercase tracking-widest block mb-3">Select System Kit</span>
              <div className="space-y-2">
                {brandKits.map(kit => (
                  <button
                    key={kit.id}
                    onClick={() => dispatch(selectBrandKit(kit.id))}
                    className={`w-full p-3 rounded-xl border text-left flex items-center justify-between transition-all ${
                      brandKit.id === kit.id
                        ? 'border-indigo-500 bg-indigo-600/10 text-white shadow-lg shadow-indigo-500/5'
                        : 'border-slate-900 bg-slate-900/40 text-slate-400 hover:border-slate-800'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-bold">{kit.name}</div>
                      <div className="text-[10px] opacity-60 font-mono mt-0.5">{kit.fontFamily}</div>
                    </div>
                    {/* Visual dot colors indicator */}
                    <div className="flex gap-1">
                      <span className="w-3 h-3 rounded-full border border-slate-800" style={{ backgroundColor: kit.primaryColor }} />
                      <span className="w-3 h-3 rounded-full border border-slate-800" style={{ backgroundColor: kit.backgroundColor }} />
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="border-t border-slate-900 pt-4 space-y-4">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-400 uppercase tracking-widest">
                <Sliders className="w-3.5 h-3.5" />
                Customize Tokens
              </div>

              {/* Token Pickers */}
              <div className="space-y-3">
                {/* Primary Color */}
                <div>
                  <label className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider block mb-1">Primary Brand Accent</label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={brandKit.primaryColor}
                      onChange={(e) => dispatch(updateBrandKitTokens({ primaryColor: e.target.value }))}
                      className="w-8 h-8 rounded border border-slate-800 bg-transparent cursor-pointer"
                    />
                    <input
                      type="text"
                      value={brandKit.primaryColor}
                      onChange={(e) => dispatch(updateBrandKitTokens({ primaryColor: e.target.value }))}
                      className="flex-1 bg-dark-950 border border-slate-900 rounded px-2.5 py-1 text-xs text-slate-300 font-mono"
                    />
                  </div>
                </div>

                {/* Secondary Color */}
                <div>
                  <label className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider block mb-1">Secondary Color</label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={brandKit.secondaryColor}
                      onChange={(e) => dispatch(updateBrandKitTokens({ secondaryColor: e.target.value }))}
                      className="w-8 h-8 rounded border border-slate-800 bg-transparent cursor-pointer"
                    />
                    <input
                      type="text"
                      value={brandKit.secondaryColor}
                      onChange={(e) => dispatch(updateBrandKitTokens({ secondaryColor: e.target.value }))}
                      className="flex-1 bg-dark-950 border border-slate-900 rounded px-2.5 py-1 text-xs text-slate-300 font-mono"
                    />
                  </div>
                </div>

                {/* Background Color */}
                <div>
                  <label className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider block mb-1">Frame Background</label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={brandKit.backgroundColor}
                      onChange={(e) => dispatch(updateBrandKitTokens({ backgroundColor: e.target.value }))}
                      className="w-8 h-8 rounded border border-slate-800 bg-transparent cursor-pointer"
                    />
                    <input
                      type="text"
                      value={brandKit.backgroundColor}
                      onChange={(e) => dispatch(updateBrandKitTokens({ backgroundColor: e.target.value }))}
                      className="flex-1 bg-dark-950 border border-slate-900 rounded px-2.5 py-1 text-xs text-slate-300 font-mono"
                    />
                  </div>
                </div>

                {/* Card Background */}
                <div>
                  <label className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider block mb-1">Card / Input Fill</label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={brandKit.cardColor}
                      onChange={(e) => dispatch(updateBrandKitTokens({ cardColor: e.target.value }))}
                      className="w-8 h-8 rounded border border-slate-800 bg-transparent cursor-pointer"
                    />
                    <input
                      type="text"
                      value={brandKit.cardColor}
                      onChange={(e) => dispatch(updateBrandKitTokens({ cardColor: e.target.value }))}
                      className="flex-1 bg-dark-950 border border-slate-900 rounded px-2.5 py-1 text-xs text-slate-300 font-mono"
                    />
                  </div>
                </div>

                {/* Border Radius */}
                <div>
                  <label className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider block mb-1">Border Radius: {brandKit.borderRadius}px</label>
                  <input
                    type="range"
                    min="0"
                    max="32"
                    value={brandKit.borderRadius}
                    onChange={(e) => dispatch(updateBrandKitTokens({ borderRadius: parseInt(e.target.value) }))}
                    className="w-full h-1 bg-slate-900 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                  />
                </div>

                {/* Font Family selector */}
                <div>
                  <label className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider block mb-1">Font Family</label>
                  <select
                    value={brandKit.fontFamily}
                    onChange={(e) => dispatch(updateBrandKitTokens({ fontFamily: e.target.value }))}
                    className="w-full bg-dark-950 border border-slate-900 rounded px-2.5 py-1.5 text-xs text-slate-300 focus:outline-none"
                  >
                    <option value="Inter">Inter (Sans)</option>
                    <option value="Outfit">Outfit (Display)</option>
                    <option value="monospace">Courier (Monospace)</option>
                    <option value="Georgia">Georgia (Serif)</option>
                  </select>
                </div>
              </div>
            </div>
            
            <div className="text-[10px] text-slate-500 leading-relaxed bg-slate-900/30 border border-slate-900/60 rounded-xl p-3">
              <Sparkles className="w-3.5 h-3.5 text-indigo-400 inline mr-1" />
              <strong>AI Design Engine Sync</strong>: Any change here will automatically be injected as visual constraints when querying <code className="text-slate-400">{MODEL_NAME}</code> model.
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
