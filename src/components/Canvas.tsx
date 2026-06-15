import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useAppDispatch, useAppSelector } from '../store';
import {
  setSelectedIds,
  updateElement,
  addElement,
  deleteSelected,
  setZoom,
  setPan,
  addComment,
  resolveComment,
  pushHistory,
  updateCollaboratorCursor,
  clearSelection
} from '../store/canvasSlice';
import type { CanvasElement, Comment } from '../types/canvas';
import {
  MousePointer2,
  Square,
  Circle,
  Type,
  Minus,
  Hand,
  MessageSquare,
  Frame,
  PenTool,
  ZoomIn,
  ZoomOut,
  Component,
  Check,
  X,
  Maximize2,
  Trash2,
  Copy,
  ChevronsUp,
  Group,
  Lock
} from 'lucide-react';
import * as FaIcons from 'react-icons/fa';

// ── Tool Types ─────────────────────────────────────────────────────────────────
type ToolId = 'move' | 'frame' | 'rect' | 'ellipse' | 'line' | 'text' | 'pen' | 'hand' | 'comment' | 'component';

interface Tool {
  id: ToolId;
  label: string;
  shortcut: string;
  icon: React.ReactNode;
  group?: string;
}

const TOOLS: Tool[] = [
  { id: 'move',      label: 'Move',       shortcut: 'V', icon: <MousePointer2 className="w-4 h-4" />, group: 'select' },
  { id: 'hand',      label: 'Hand (Pan)', shortcut: 'H', icon: <Hand          className="w-4 h-4" />, group: 'select' },
  { id: 'frame',     label: 'Frame',      shortcut: 'F', icon: <Frame         className="w-4 h-4" />, group: 'insert' },
  { id: 'rect',      label: 'Rectangle',  shortcut: 'R', icon: <Square        className="w-4 h-4" />, group: 'insert' },
  { id: 'ellipse',   label: 'Ellipse',    shortcut: 'O', icon: <Circle        className="w-4 h-4" />, group: 'insert' },
  { id: 'line',      label: 'Line',       shortcut: 'L', icon: <Minus         className="w-4 h-4" />, group: 'insert' },
  { id: 'text',      label: 'Text',       shortcut: 'T', icon: <Type          className="w-4 h-4" />, group: 'insert' },
  { id: 'pen',       label: 'Pen',        shortcut: 'P', icon: <PenTool       className="w-4 h-4" />, group: 'insert' },
  { id: 'component', label: 'Component',  shortcut: 'K', icon: <Component     className="w-4 h-4" />, group: 'insert' },
  { id: 'comment',   label: 'Comment',    shortcut: 'C', icon: <MessageSquare className="w-4 h-4" />, group: 'action' },
];

const SHORTCUT_MAP: Record<string, ToolId> = {
  v: 'move', h: 'hand', f: 'frame', r: 'rect',
  o: 'ellipse', l: 'line', t: 'text', p: 'pen',
  k: 'component', c: 'comment',
};

// ── Helpers ────────────────────────────────────────────────────────────────────
const genId = (prefix: string) =>
  `${prefix}-${Math.random().toString(36).substr(2, 9)}`;

export default function Canvas() {
  const dispatch = useAppDispatch();
  const { elements, selectedIds, zoom, panX, panY, collaborators, comments, brandKit } =
    useAppSelector(state => state.canvas);

  const canvasRef  = useRef<HTMLDivElement>(null);
  const drawStart  = useRef<{ x: number; y: number } | null>(null);
  const dragStart  = useRef({ x: 0, y: 0 });
  const elementStarts = useRef<Map<string, { x: number; y: number; w: number; h: number }>>(new Map());
  const spaceDown  = useRef(false);
  const draggedIdsRef = useRef<string[]>([]);

  // ── Local state ─────────────────────────────────────────────────────────────
  const [activeTool, setActiveTool]     = useState<ToolId>('move');
  const [isPanning,  setIsPanning]      = useState(false);
  const [isDragging, setIsDragging]     = useState(false);
  const [isResizing, setIsResizing]     = useState<null | { elId: string; handle: string }>(null);
  const [isSelecting, setIsSelecting]   = useState(false);
  const [isDrawing,  setIsDrawing]      = useState(false);
  const [drawingEl,  setDrawingEl]      = useState<CanvasElement | null>(null);
  const [selectionBox, setSelectionBox] = useState<null | { startX: number; startY: number; currentX: number; currentY: number }>(null);

  const [snapGuideX, setSnapGuideX] = useState<number | null>(null);
  const [snapGuideY, setSnapGuideY] = useState<number | null>(null);

  const [newCommentPos,  setNewCommentPos]  = useState<null | { x: number; y: number }>(null);
  const [commentText,    setCommentText]    = useState('');
  const [activeCommentId, setActiveCommentId] = useState<string | null>(null);

  // ── Context menu state ───────────────────────────────────────────────────────
  const [contextMenu, setContextMenu] = useState<null | { x: number; y: number; elId: string }>(null);

  // ── Delete handler ─────────────────────────────────────────────────────────
  const handleDeleteSelected = () => {
    if (selectedIds.length === 0) return;
    dispatch(pushHistory());
    dispatch(deleteSelected());
  };

  // ── Duplicate handler ──────────────────────────────────────────────────────
  const handleDuplicate = () => {
    if (selectedIds.length === 0) return;
    dispatch(pushHistory());
    selectedIds.forEach(id => {
      const el = elements.find(e => e.id === id);
      if (!el) return;
      const newEl: CanvasElement = {
        ...JSON.parse(JSON.stringify(el)),
        id: `${el.type}-${Math.random().toString(36).substr(2, 9)}`,
        x: el.x + 24,
        y: el.y + 24,
        name: `${el.name} (Copy)`,
      };
      dispatch(addElement(newEl));
    });
    setContextMenu(null);
  };

  // ── Bring to front ─────────────────────────────────────────────────────────
  const handleBringToFront = () => {
    if (selectedIds.length === 0) return;
    dispatch(pushHistory());
    // Re-order: push selected elements to end of array (renders on top)
    const rest = elements.filter(el => !selectedIds.includes(el.id));
    const selected = elements.filter(el => selectedIds.includes(el.id));
    dispatch({ type: 'canvas/setElements', payload: [...rest, ...selected] });
    setContextMenu(null);
  };

  // ── Keyboard shortcuts ───────────────────────────────────────────────────────
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      // Space → hand pan temporarily
      if (e.code === 'Space') {
        e.preventDefault();
        spaceDown.current = true;
        if (canvasRef.current) canvasRef.current.style.cursor = 'grab';
        return;
      }

      // Zoom shortcuts
      if ((e.metaKey || e.ctrlKey) && e.key === '=') { e.preventDefault(); dispatch(setZoom(Math.min(4, zoom + 0.1))); return; }
      if ((e.metaKey || e.ctrlKey) && e.key === '-') { e.preventDefault(); dispatch(setZoom(Math.max(0.1, zoom - 0.1))); return; }

      // Delete selected
      if (e.key === 'Delete' || e.key === 'Backspace') {
        handleDeleteSelected();
        return;
      }

      // Duplicate
      if ((e.metaKey || e.ctrlKey) && e.key === 'd') {
        e.preventDefault();
        handleDuplicate();
        return;
      }

      // Tool shortcuts
      const tool = SHORTCUT_MAP[e.key.toLowerCase()];
      if (tool) setActiveTool(tool);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        spaceDown.current = false;
        if (canvasRef.current) canvasRef.current.style.cursor = getCursorForTool(activeTool);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup',   onKeyUp);
    return () => { window.removeEventListener('keydown', onKeyDown); window.removeEventListener('keyup', onKeyUp); };
  }, [activeTool, zoom, dispatch]);

  // Animate collaborator cursors
  useEffect(() => {
    const id = setInterval(() => {
      collaborators.forEach(col => {
        const a = Date.now() / 2000 + parseInt(col.id.slice(-1) || '0');
        dispatch(updateCollaboratorCursor({ id: col.id, x: col.x + Math.sin(a) * 1.5, y: col.y + Math.cos(a) * 1.5 }));
      });
    }, 60);
    return () => clearInterval(id);
  }, [collaborators, dispatch]);

  // Update cursor when tool changes
  useEffect(() => {
    if (canvasRef.current) canvasRef.current.style.cursor = getCursorForTool(activeTool);
  }, [activeTool]);

  // Keep latest zoom/pan values in ref to avoid re-binding wheel listener continuously
  const zoomRef = useRef(zoom);
  const panXRef = useRef(panX);
  const panYRef = useRef(panY);

  useEffect(() => {
    zoomRef.current = zoom;
    panXRef.current = panX;
    panYRef.current = panY;
  }, [zoom, panX, panY]);

  // Native non-passive wheel event listener to override browser-wide layout zoom
  useEffect(() => {
    const canvasEl = canvasRef.current;
    if (!canvasEl) return;

    const onWheelNative = (e: WheelEvent) => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) {
        const direction = e.deltaY < 0 ? 1 : -1;
        dispatch(setZoom(Math.max(0.05, Math.min(4, zoomRef.current + (direction * 0.05)))));
      } else {
        dispatch(setPan({ x: panXRef.current - e.deltaX, y: panYRef.current - e.deltaY }));
      }
    };

    canvasEl.addEventListener('wheel', onWheelNative, { passive: false });
    return () => {
      canvasEl.removeEventListener('wheel', onWheelNative);
    };
  }, [dispatch]);

  // ── Utility ──────────────────────────────────────────────────────────────────
  const screenToCanvas = useCallback((cx: number, cy: number) => {
    if (!canvasRef.current) return { x: 0, y: 0 };
    const r = canvasRef.current.getBoundingClientRect();
    return { x: (cx - r.left - panX) / zoom, y: (cy - r.top - panY) / zoom };
  }, [panX, panY, zoom]);

  function getCursorForTool(t: ToolId) {
    if (t === 'hand')    return 'grab';
    if (t === 'text')    return 'text';
    if (t === 'comment') return 'crosshair';
    if (t === 'move')    return 'default';
    return 'crosshair';
  }

  // Build a new drawing-mode element from screen start click
  function buildDrawingElement(toolId: ToolId, x: number, y: number): CanvasElement | null {
    const base = {
      id: genId(toolId),
      x, y, width: 1, height: 1,
      opacity: 1,
      borderRadius: toolId === 'frame' ? 8 : toolId === 'rect' ? brandKit.borderRadius : 0,
    };

    switch (toolId) {
      case 'frame':
        return { ...base, type: 'frame', name: 'Frame', fill: brandKit.backgroundColor, borderWidth: 1, borderColor: brandKit.primaryColor };
      case 'rect':
        return { ...base, type: 'rectangle', name: 'Rectangle', fill: brandKit.primaryColor };
      case 'ellipse':
        return { ...base, type: 'ellipse', name: 'Ellipse', fill: brandKit.secondaryColor };
      case 'line':
        return { ...base, type: 'rectangle', name: 'Line', fill: brandKit.textColor, height: 2 };
      case 'text':
        return { ...base, type: 'text', name: 'Text', fill: 'transparent', text: 'Edit text here', fontSize: 16, fontWeight: '400', color: brandKit.textColor, width: 200, height: 32 };
      case 'component':
        return { ...base, type: 'card', name: 'Component', fill: brandKit.cardColor, borderWidth: 1, borderColor: brandKit.primaryColor, borderRadius: brandKit.borderRadius, width: 200, height: 120 };
      case 'pen':
        return { ...base, type: 'rectangle', name: 'Path', fill: brandKit.accentColor, borderRadius: 0 };
      default:
        return null;
    }
  }

  // ── Mouse Handlers ───────────────────────────────────────────────────────────
  const handleMouseDown = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest('.comment-popover') || target.closest('.comment-pin')) return;
    setContextMenu(null); // close context menu on any click

    const { x, y } = screenToCanvas(e.clientX, e.clientY);

    // ── Comment tool ─────────────────────────────────────────────────────────
    if (activeTool === 'comment') {
      setNewCommentPos({ x, y });
      return;
    }

    // ── Hand / pan ───────────────────────────────────────────────────────────
    if (activeTool === 'hand' || spaceDown.current || e.button === 1) {
      setIsPanning(true);
      dragStart.current = { x: e.clientX, y: e.clientY };
      if (canvasRef.current) canvasRef.current.style.cursor = 'grabbing';
      return;
    }

    // ── Drawing tools ─────────────────────────────────────────────────────────
    const drawTools: ToolId[] = ['frame','rect','ellipse','line','text','pen','component'];
    if (drawTools.includes(activeTool)) {
      // For text, just place immediately (small fixed default)
      const newEl = buildDrawingElement(activeTool, x, y);
      if (newEl) {
        drawStart.current = { x, y };
        setIsDrawing(true);
        setDrawingEl(newEl);
        dispatch(clearSelection());
      }
      return;
    }

    // ── Move tool ─────────────────────────────────────────────────────────────
    const handleEl = target.closest('[data-handle]');
    if (handleEl && selectedIds.length === 1) {
      const handle = handleEl.getAttribute('data-handle')!;
      const el = elements.find(i => i.id === selectedIds[0]);
      if (el) {
        if (el.locked) return; // Prevent resizing locked element
        setIsResizing({ elId: el.id, handle });
        dragStart.current = { x: e.clientX, y: e.clientY };
        elementStarts.current.set(el.id, { x: el.x, y: el.y, w: el.width, h: el.height });
      }
      return;
    }

    const elNode = target.closest('[data-element-id]');
    if (elNode) {
      const elId = elNode.getAttribute('data-element-id')!;
      let nextSelectedIds: string[];
      if (e.shiftKey) {
        // Shift-click: toggle this element in the current selection
        nextSelectedIds = selectedIds.includes(elId)
          ? selectedIds.filter(i => i !== elId)
          : [...selectedIds, elId];
      } else {
        // Plain click: always select ONLY this element (fixes "all frames move" bug)
        nextSelectedIds = [elId];
      }
      dispatch(setSelectedIds(nextSelectedIds));
      setIsDragging(true);
      dragStart.current = { x: e.clientX, y: e.clientY };
      draggedIdsRef.current = nextSelectedIds;
      elementStarts.current.clear();
      nextSelectedIds.forEach(id => {
        const it = elements.find(x => x.id === id);
        if (it) elementStarts.current.set(id, { x: it.x, y: it.y, w: it.width, h: it.height });
      });
    } else {
      dispatch(clearSelection());
      setActiveCommentId(null);
      setIsSelecting(true);
      setSelectionBox({ startX: x, startY: y, currentX: x, currentY: y });
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isPanning) {
      const dx = e.clientX - dragStart.current.x;
      const dy = e.clientY - dragStart.current.y;
      dispatch(setPan({ x: panX + dx, y: panY + dy }));
      dragStart.current = { x: e.clientX, y: e.clientY };
      return;
    }

    const { x, y } = screenToCanvas(e.clientX, e.clientY);

    // Live drawing resize
    if (isDrawing && drawingEl && drawStart.current) {
      const sx = drawStart.current.x, sy = drawStart.current.y;
      const w  = Math.max(2, Math.abs(x - sx));
      const h  = drawingEl.type === 'rectangle' && drawingEl.name === 'Line' ? 2 : Math.max(2, Math.abs(y - sy));
      setDrawingEl({
        ...drawingEl,
        x: Math.min(x, sx),
        y: Math.min(y, sy),
        width: w, height: h
      });
      return;
    }

    if (isSelecting && selectionBox) {
      setSelectionBox(prev => prev ? { ...prev, currentX: x, currentY: y } : null);
      return;
    }

    if (isDragging && draggedIdsRef.current.length > 0) {
      const dx = (e.clientX - dragStart.current.x) / zoom;
      const dy = (e.clientY - dragStart.current.y) / zoom;
      let sx: number | null = null, sy: number | null = null;
      const snapThresh = 6;
      draggedIdsRef.current.forEach(id => {
        const s = elementStarts.current.get(id);
        if (!s) return;
        let nx = s.x + dx, ny = s.y + dy;
        elements.forEach(o => {
          if (o.id === id || o.parentId) return;
          if (Math.abs(nx - o.x) < snapThresh)              { nx = o.x;                         sx = o.x; }
          if (Math.abs(nx + s.w/2 - o.x - o.width/2) < snapThresh) { nx = o.x + o.width/2 - s.w/2; sx = o.x + o.width/2; }
          if (Math.abs(ny - o.y) < snapThresh)              { ny = o.y;                         sy = o.y; }
        });
        dispatch(updateElement({ id, updates: { x: nx, y: ny } }));
      });
      setSnapGuideX(sx); setSnapGuideY(sy);
      return;
    }

    if (isResizing && selectedIds.length === 1) {
      const { elId, handle } = isResizing;
      const s = elementStarts.current.get(elId);
      if (!s) return;
      const dx = (e.clientX - dragStart.current.x) / zoom;
      const dy = (e.clientY - dragStart.current.y) / zoom;
      let nx = s.x, ny = s.y, nw = s.w, nh = s.h;
      if (handle.includes('e')) nw = Math.max(10, s.w + dx);
      if (handle.includes('s')) nh = Math.max(10, s.h + dy);
      if (handle.includes('w')) { const d = Math.min(s.w - 10, dx); nx = s.x + d; nw = s.w - d; }
      if (handle.includes('n')) { const d = Math.min(s.h - 10, dy); ny = s.y + d; nh = s.h - d; }
      dispatch(updateElement({ id: elId, updates: { x: nx, y: ny, width: nw, height: nh } }));
    }
  };

  const handleMouseUp = () => {
    // Commit drawn element
    if (isDrawing && drawingEl) {
      if (drawingEl.width > 4 || drawingEl.height > 4) {
        dispatch(pushHistory());
        dispatch(addElement(drawingEl));
      }
      setIsDrawing(false);
      setDrawingEl(null);
      drawStart.current = null;
      // Switch back to move after text/component, keep shape tools active
      if (activeTool === 'text' || activeTool === 'component') setActiveTool('move');
      return;
    }

    if (isSelecting && selectionBox) {
      const x1 = Math.min(selectionBox.startX, selectionBox.currentX);
      const y1 = Math.min(selectionBox.startY, selectionBox.currentY);
      const x2 = Math.max(selectionBox.startX, selectionBox.currentX);
      const y2 = Math.max(selectionBox.startY, selectionBox.currentY);
      const hits = elements
        .filter(el => el.type !== 'frame' && el.x >= x1 && el.x + el.width <= x2 && el.y >= y1 && el.y + el.height <= y2)
        .map(el => el.id);
      if (hits.length > 0) dispatch(setSelectedIds(hits));
    }

    setSnapGuideX(null); setSnapGuideY(null);
    if (isDragging || isResizing) dispatch(pushHistory());
    setIsPanning(false); setIsDragging(false);
    draggedIdsRef.current = [];
    setIsResizing(null); setIsSelecting(false); setSelectionBox(null);
    if (canvasRef.current && !spaceDown.current) canvasRef.current.style.cursor = getCursorForTool(activeTool);
  };

  const handleAddComment = () => {
    if (!commentText.trim() || !newCommentPos) return;
    const c: Comment = {
      id: genId('comm'),
      x: newCommentPos.x, y: newCommentPos.y,
      author: 'You', avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=64&q=80',
      text: commentText, timestamp: 'Just now', resolved: false
    };
    dispatch(addComment(c));
    setCommentText(''); setNewCommentPos(null);
  };

  // ── Rendering ────────────────────────────────────────────────────────────────
  const renderNode = (el: CanvasElement) => {
    if (el.hidden) return null;
    const isSelected = selectedIds.includes(el.id);
    const style: React.CSSProperties = {
      position: 'absolute', left: el.x, top: el.y,
      width: el.width, height: el.height, opacity: el.opacity ?? 1,
      fontFamily: brandKit.fontFamily,
    };
    if (el.locked) {
      style.pointerEvents = 'none';
    }
    if (el.type !== 'text') {
      style.backgroundColor = el.fill;
      if (el.borderRadius) style.borderRadius = el.borderRadius;
      if (el.borderWidth) style.border = `${el.borderWidth}px solid ${el.borderColor || '#4f46e5'}`;
      if (el.type === 'ellipse') style.borderRadius = '50%';
    }
    if (el.color)      style.color      = el.color;
    if (el.fontSize)   style.fontSize   = el.fontSize;
    if (el.fontWeight) style.fontWeight = el.fontWeight;
    if (el.textAlign)  style.textAlign  = el.textAlign;
    if (el.type === 'text') {
      style.lineHeight = 1.35;
    }
    if (el.type === 'frame' && el.layoutMode && el.layoutMode !== 'none') {
      style.display = 'flex';
      style.flexDirection = el.layoutMode === 'horizontal' ? 'row' : 'column';
      if (el.itemSpacing) style.gap = el.itemSpacing;
      if (el.padding) style.padding = el.padding;
    }

    const selClass = isSelected
      ? `${el.locked ? 'ring-2 ring-amber-500/85' : 'ring-2 ring-indigo-500'} ring-offset-1 ring-offset-slate-950 z-20`
      : 'hover:ring-1 hover:ring-indigo-400/40';
    const typeClass =
      el.type === 'button'  ? 'flex items-center justify-center font-semibold text-xs select-none' :
      el.type === 'input'   ? 'flex items-center text-[11px] px-3' :
      el.type === 'text'    ? 'whitespace-pre-wrap leading-normal pointer-events-none' : '';

    return (
      <div
        key={el.id}
        data-element-id={el.id}
        style={style}
        className={`select-none ${(el.type === 'image' || el.type === 'icon') ? 'overflow-hidden' : ''} ${selClass} ${typeClass}`}
      >
        {el.type === 'image' && (
          <img
            src={el.imageUrl || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=600&q=80'}
            alt={el.name}
            className="w-full h-full object-cover pointer-events-none select-none absolute inset-0"
          />
        )}
        {el.type === 'icon' && (() => {
          const IconComponent = (FaIcons as any)[el.iconName || 'FaRocket'];
          return IconComponent ? (
            <IconComponent className="w-full h-full pointer-events-none select-none absolute inset-0" style={{ color: el.color }} />
          ) : (
            <span className="text-[9px] text-red-500 font-mono absolute inset-0 flex items-center justify-center font-bold">?</span>
          );
        })()}
        {el.text || ''}
        {/* Render children for ANY container type: frame, card, or rectangle used as a group */}
        {elements.filter(c => c.parentId === el.id).map(c => renderNode(c))}
        {isSelected && selectedIds.length === 1 && !isPanning && (
          <>
            {/* Corner handles */}
            {!el.locked && ['nw','ne','se','sw'].map(h => (
              <div key={h} data-handle={h}
                className={`absolute w-3 h-3 bg-white border-2 border-indigo-500 rounded-sm z-30 ${
                  h === 'nw' ? '-left-1.5 -top-1.5 cursor-nwse-resize' :
                  h === 'ne' ? '-right-1.5 -top-1.5 cursor-nesw-resize' :
                  h === 'se' ? '-right-1.5 -bottom-1.5 cursor-nwse-resize' :
                             '-left-1.5 -bottom-1.5 cursor-nesw-resize'
                }`}
              />
            ))}
            {/* Edge handles */}
            {!el.locked && [
              { h:'n', cls:'left-1/2 -top-1.5 -translate-x-1/2 cursor-ns-resize w-3 h-2.5' },
              { h:'s', cls:'left-1/2 -bottom-1.5 -translate-x-1/2 cursor-ns-resize w-3 h-2.5' },
              { h:'w', cls:'top-1/2 -left-1.5 -translate-y-1/2 cursor-ew-resize w-2.5 h-3' },
              { h:'e', cls:'top-1/2 -right-1.5 -translate-y-1/2 cursor-ew-resize w-2.5 h-3' },
            ].map(({ h, cls }) => (
              <div key={h} data-handle={h}
                className={`absolute bg-white border-2 border-indigo-500 rounded-sm z-30 ${cls}`}
              />
            ))}
            {/* Locked indicator badge */}
            {el.locked && (
              <div className="absolute -top-6 left-0 px-1.5 py-0.5 bg-amber-600 text-white text-[9px] font-semibold rounded shadow-md z-30 whitespace-nowrap flex items-center gap-1">
                <Lock className="w-2.5 h-2.5" />
                LOCKED
              </div>
            )}
            {/* Size badge */}
            {!el.locked && (
              <div className="absolute -bottom-6 left-0 px-1.5 py-0.5 bg-indigo-600 text-white text-[9px] font-mono rounded shadow-md select-none pointer-events-none z-30 whitespace-nowrap">
                {Math.round(el.width)} × {Math.round(el.height)}
              </div>
            )}
          </>
        )}
      </div>
    );
  };

  // Root-level elements = anything without a parentId.
  // We split frames vs non-frames only for z-ordering (frames as artboard backdrops).
  const frames        = elements.filter(el => el.type === 'frame' && !el.parentId);
  const freeElements  = elements.filter(el => !el.parentId && el.type !== 'frame');
  // Note: elements WITH a parentId are rendered recursively inside renderNode above.

  // ── Toolbar ──────────────────────────────────────────────────────────────────
  const toolGroups = [
    TOOLS.filter(t => t.group === 'select'),
    TOOLS.filter(t => t.group === 'insert'),
    TOOLS.filter(t => t.group === 'action'),
  ];

  return (
    <div className="flex-1 h-full flex flex-col overflow-hidden relative bg-slate-950">
      {/* ─── TOP TOOLBAR (Figma-style) ─────────────────────────────────────────── */}
      <div className="flex-shrink-0 h-12 bg-slate-950 border-b border-slate-900 flex items-center justify-between px-4 z-30 shadow-sm">
        {/* Tool groups */}
        <div className="flex items-center gap-1.5">
          {toolGroups.map((group, gi) => (
            <React.Fragment key={gi}>
              {gi > 0 && <div className="w-px h-5 bg-slate-800 mx-1" />}
              <div className="flex items-center gap-0.5 bg-slate-900/50 rounded-lg p-0.5">
                {group.map(tool => (
                  <button
                    key={tool.id}
                    onClick={() => setActiveTool(tool.id)}
                    title={`${tool.label}  [${tool.shortcut}]`}
                    className={`relative group flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-all duration-150 ${
                      activeTool === tool.id
                        ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/25'
                        : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800'
                    }`}
                  >
                    {tool.icon}
                    <span className="hidden sm:inline">{tool.label}</span>
                    {/* Keyboard shortcut badge */}
                    <span className={`text-[9px] font-mono px-0.5 rounded ${
                      activeTool === tool.id ? 'text-indigo-200' : 'text-slate-600 group-hover:text-slate-400'
                    }`}>
                      {tool.shortcut}
                    </span>
                  </button>
                ))}
              </div>
            </React.Fragment>
          ))}
        </div>

        {/* Zoom controls */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => dispatch(setZoom(Math.max(0.1, zoom - 0.1)))}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-all"
            title="Zoom Out  [Ctrl -]"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => dispatch(setZoom(1))}
            className="text-[11px] font-mono text-slate-300 hover:text-white min-w-[48px] text-center px-2 py-1 hover:bg-slate-800 rounded-lg transition-all"
            title="Reset Zoom to 100%"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            onClick={() => dispatch(setZoom(Math.min(4, zoom + 0.1)))}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-all"
            title="Zoom In  [Ctrl +]"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <div className="w-px h-4 bg-slate-800" />
          <button
            onClick={() => { dispatch(setZoom(1)); dispatch(setPan({ x: 0, y: 0 })); }}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-all"
            title="Fit to Screen"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* ─── CANVAS AREA ──────────────────────────────────────────────────────── */}
      <div
        ref={canvasRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onContextMenu={(e) => {
          e.preventDefault();
          const target = e.target as HTMLElement;
          const elNode = target.closest('[data-element-id]');
          if (elNode) {
            const elId = elNode.getAttribute('data-element-id')!;
            if (!selectedIds.includes(elId)) dispatch(setSelectedIds([elId]));
            setContextMenu({ x: e.clientX, y: e.clientY, elId });
          } else {
            setContextMenu(null);
          }
        }}
        className="flex-1 overflow-hidden relative"
      >
        {/* Dot-grid background */}
        <div
          className="absolute inset-0 canvas-grid"
          style={{ backgroundPosition: `${panX}px ${panY}px` }}
        />

        {/* Panning + zooming wrapper */}
        <div
          className="absolute top-0 left-0 origin-top-left"
          style={{ transform: `translate(${panX}px,${panY}px) scale(${zoom})` }}
        >
          {/* Smart snap guides */}
          {snapGuideX !== null && (
            <div className="snap-guide-x" style={{ left: snapGuideX }} />
          )}
          {snapGuideY !== null && (
            <div className="snap-guide-y" style={{ top: snapGuideY }} />
          )}

          {/* Render all elements */}
          {frames.map(f => renderNode(f))}
          {freeElements.map(el => renderNode(el))}

          {/* Live drawing ghost */}
          {isDrawing && drawingEl && (() => {
            const s: React.CSSProperties = {
              position: 'absolute',
              left: drawingEl.x, top: drawingEl.y,
              width: drawingEl.width, height: drawingEl.height,
              backgroundColor: drawingEl.type !== 'text' ? drawingEl.fill : 'transparent',
              border: `2px dashed ${brandKit.primaryColor}`,
              opacity: 0.7,
              borderRadius: drawingEl.borderRadius ?? 0,
              pointerEvents: 'none',
              zIndex: 50,
            };
            if (drawingEl.type === 'ellipse') s.borderRadius = '50%';
            return <div style={s} />;
          })()}

          {/* Drag-select box */}
          {isSelecting && selectionBox && (
            <div
              className="selection-box absolute pointer-events-none z-40"
              style={{
                left:   Math.min(selectionBox.startX, selectionBox.currentX),
                top:    Math.min(selectionBox.startY, selectionBox.currentY),
                width:  Math.abs(selectionBox.currentX - selectionBox.startX),
                height: Math.abs(selectionBox.currentY - selectionBox.startY),
              }}
            />
          )}

          {/* Collaborator live cursors */}
          {collaborators.map(col => (
            <div key={col.id} className="absolute pointer-events-none z-30"
              style={{ transform: `translate(${col.x}px,${col.y}px)`, transition: 'transform 60ms linear' }}
            >
              <span className="w-2.5 h-2.5 rounded-full absolute -top-1 -left-1" style={{ backgroundColor: col.color }} />
              <svg className="w-4 h-4" style={{ fill: col.color }} viewBox="0 0 24 24">
                <path d="M4 3l16 11-7 2 7 7-3 1-7-8-6 5V3z" />
              </svg>
              <div className="ml-3 -mt-1 px-2 py-0.5 rounded text-[9px] font-bold text-white" style={{ backgroundColor: col.color }}>
                {col.name}
              </div>
            </div>
          ))}

          {/* Comment pins */}
          {comments.filter(c => !c.resolved).map(comm => (
            <div key={comm.id} className="absolute z-40 comment-pin" style={{ left: comm.x, top: comm.y }}>
              <button
                onClick={() => setActiveCommentId(activeCommentId === comm.id ? null : comm.id)}
                className="w-7 h-7 rounded-full bg-amber-500 hover:bg-amber-400 border-2 border-white flex items-center justify-center text-white shadow-lg text-xs hover:scale-110 transition-transform"
              >
                💬
              </button>
              {activeCommentId === comm.id && (
                <div className="absolute top-8 left-0 w-64 p-3 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl z-50 comment-popover">
                  <div className="flex items-center gap-2 mb-2">
                    <img src={comm.avatar} alt="" className="w-6 h-6 rounded-full object-cover" />
                    <div>
                      <div className="text-[10px] font-bold text-white">{comm.author}</div>
                      <div className="text-[9px] text-slate-500">{comm.timestamp}</div>
                    </div>
                  </div>
                  <div className="text-xs text-slate-300 bg-slate-950/40 p-2 rounded-lg mb-2">{comm.text}</div>
                  <button
                    onClick={() => { dispatch(resolveComment(comm.id)); setActiveCommentId(null); }}
                    className="w-full py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-[10px] font-bold flex items-center justify-center gap-1 transition-colors"
                  >
                    <Check className="w-3 h-3" /> Resolve
                  </button>
                </div>
              )}
            </div>
          ))}

          {/* New comment placement */}
          {newCommentPos && (
            <div className="absolute z-50 comment-popover p-3 bg-slate-900 border border-slate-700 rounded-xl shadow-xl"
              style={{ left: newCommentPos.x, top: newCommentPos.y }}
            >
              <div className="text-[10px] font-bold text-amber-400 mb-1.5">📌 New Comment</div>
              <div className="flex gap-2">
                <input
                  type="text" value={commentText} onChange={e => setCommentText(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleAddComment()}
                  placeholder="Leave feedback..."
                  className="bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white placeholder-slate-600 focus:outline-none w-44 focus:border-indigo-500"
                  autoFocus
                />
                <button onClick={handleAddComment} className="p-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg transition-all">
                  <Check className="w-4 h-4" />
                </button>
                <button onClick={() => setNewCommentPos(null)} className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-400 rounded-lg">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ─── FLOATING SELECTION ACTION BAR ──────────────────────────────────── */}
      {selectedIds.length > 0 && !isDrawing && (
        <div
          className="absolute z-40 flex items-center gap-1 bg-slate-900 border border-slate-700 rounded-xl px-2 py-1.5 shadow-2xl shadow-black/40 animate-fade-in"
          style={{ top: 14, right: 16 }}
        >
          {/* Selection info */}
          <span className="text-[10px] text-slate-400 font-mono pr-2 border-r border-slate-700">
            {selectedIds.length === 1
              ? elements.find(el => el.id === selectedIds[0])?.name || 'Element'
              : `${selectedIds.length} elements`}
          </span>

          {/* Duplicate button */}
          <button
            onClick={handleDuplicate}
            title="Duplicate [Ctrl+D]"
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium text-slate-300 hover:text-white hover:bg-slate-700 transition-all active:scale-95"
          >
            <Copy className="w-3.5 h-3.5" />
            Duplicate
          </button>

          {/* Bring to front */}
          <button
            onClick={handleBringToFront}
            title="Bring to Front"
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium text-slate-300 hover:text-white hover:bg-slate-700 transition-all active:scale-95"
          >
            <ChevronsUp className="w-3.5 h-3.5" />
            Front
          </button>

          <div className="w-px h-4 bg-slate-700" />

          {/* DELETE button — red, prominent */}
          <button
            onClick={handleDeleteSelected}
            title="Delete [Del]"
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-red-400 hover:text-white hover:bg-red-600 border border-transparent hover:border-red-500 transition-all active:scale-95"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Remove
          </button>
        </div>
      )}

      {/* ─── RIGHT-CLICK CONTEXT MENU ─────────────────────────────────────────── */}
      {contextMenu && (
        <div
          className="fixed z-50 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl shadow-black/60 py-1.5 min-w-[180px] animate-fade-in"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onMouseDown={e => e.stopPropagation()}
        >
          {/* Context header */}
          <div className="px-3 py-1.5 text-[10px] text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-800 mb-1">
            {elements.find(el => el.id === contextMenu.elId)?.name || 'Element'}
          </div>

          <button
            onClick={handleDuplicate}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-slate-300 hover:text-white hover:bg-slate-800 transition-colors text-left"
          >
            <Copy className="w-3.5 h-3.5 text-indigo-400" />
            Duplicate
            <span className="ml-auto text-[10px] text-slate-600 font-mono">⌘D</span>
          </button>

          <button
            onClick={handleBringToFront}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-slate-300 hover:text-white hover:bg-slate-800 transition-colors text-left"
          >
            <ChevronsUp className="w-3.5 h-3.5 text-emerald-400" />
            Bring to Front
          </button>

          <button
            onClick={() => {
              if (selectedIds.length === 0) return;
              // Send to back: move selected elements to start of array
              const rest = elements.filter(el => !selectedIds.includes(el.id));
              const selected = elements.filter(el => selectedIds.includes(el.id));
              dispatch(pushHistory());
              dispatch({ type: 'canvas/setElements', payload: [...selected, ...rest] });
              setContextMenu(null);
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-slate-300 hover:text-white hover:bg-slate-800 transition-colors text-left"
          >
            <Group className="w-3.5 h-3.5 text-amber-400" />
            Send to Back
          </button>

          <div className="border-t border-slate-800 my-1" />

          <button
            onClick={() => { handleDeleteSelected(); setContextMenu(null); }}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-red-400 hover:text-white hover:bg-red-600/80 transition-colors text-left font-semibold"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete
            <span className="ml-auto text-[10px] font-mono opacity-60">Del</span>
          </button>
        </div>
      )}

      {/* ─── BOTTOM STATUS BAR ────────────────────────────────────────────────── */}
      <div className="flex-shrink-0 h-7 bg-slate-950 border-t border-slate-900 flex items-center px-4 gap-6 text-[10px] font-mono text-slate-500 z-20">
        <span>Tool: <span className="text-indigo-400 font-semibold uppercase">{activeTool}</span></span>
        <span className="text-slate-700">|</span>
        <span>Zoom: <span className="text-slate-300">{Math.round(zoom * 100)}%</span></span>
        <span className="text-slate-700">|</span>
        <span>Layers: <span className="text-slate-300">{elements.length}</span></span>
        <span className="text-slate-700">|</span>
        {selectedIds.length > 0
          ? <span>Selected: <span className="text-emerald-400">{selectedIds.length} element{selectedIds.length > 1 ? 's' : ''}</span></span>
          : <span className="text-slate-600">Click to select • Drag to create • Right-click for options</span>
        }
      </div>
    </div>
  );
}
