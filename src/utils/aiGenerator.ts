import { CanvasElement, BrandKit } from '../types/canvas';

export const MODEL_NAME = import.meta.env.VITE_LLM_MODEL || 'gemma4';
export const API_KEY = import.meta.env.VITE_LLM_API_KEY || '8d0eb20a9fe5bc3b4856dcce57eed3205a5c45cf22df0b36e00ff720e1cafb0e';

// Helper to generate unique IDs
const genId = (prefix: string) => `${prefix}-${Math.random().toString(36).substr(2, 9)}`;

/**
 * Attempt to repair a truncated JSON string containing design flow elements.
 * It finds the last closed object in the "elements" array and properly closes it.
 */
function repairTruncatedJson(rawText: string): { parsed: any; isTruncated: boolean } {
  let text = rawText.trim();
  
  // Clean markdown blocks first
  if (text.startsWith('```')) {
    const lines = text.split('\n');
    if (lines[0].startsWith('```')) {
      lines.shift();
    }
    if (lines.length > 0 && lines[lines.length - 1].trim() === '```') {
      lines.pop();
    }
    text = lines.join('\n').trim();
  }

  // Try parsing normally first
  try {
    const parsed = JSON.parse(text);
    return { parsed, isTruncated: false };
  } catch (normalError) {
    console.warn("JSON parsing failed, attempting repair:", normalError);
  }

  // Scan the string to find the last complete element object in the "elements" array
  let inString = false;
  let escape = false;
  let braceDepth = 0;
  let bracketDepth = 0;
  let lastCompleteElementEnd = -1;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (escape) {
      escape = false;
      continue;
    }
    if (char === '\\') {
      escape = true;
      continue;
    }
    if (char === '"') {
      inString = !inString;
      continue;
    }
    if (inString) {
      continue;
    }

    if (char === '{') {
      braceDepth++;
    } else if (char === '}') {
      braceDepth--;
      if (braceDepth === 1 && bracketDepth === 1) {
        lastCompleteElementEnd = i;
      }
    } else if (char === '[') {
      bracketDepth++;
    } else if (char === ']') {
      bracketDepth--;
    }
  }

  if (lastCompleteElementEnd !== -1) {
    const cutText = text.substring(0, lastCompleteElementEnd + 1);
    const repairedText = cutText + '\n  ]\n}';
    try {
      const parsed = JSON.parse(repairedText);
      return { parsed, isTruncated: true };
    } catch (repairError) {
      console.error("Failed to parse scanned repaired JSON:", repairError);
    }
  }

  // Fallback: simple character-by-character braces/bracket balancing
  let bracesToClose = 0;
  let bracketsToClose = 0;
  inString = false;
  escape = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (escape) {
      escape = false;
      continue;
    }
    if (char === '\\') {
      escape = true;
      continue;
    }
    if (char === '"') {
      inString = !inString;
      continue;
    }
    if (inString) {
      continue;
    }
    if (char === '{') bracesToClose++;
    if (char === '}') bracesToClose--;
    if (char === '[') bracketsToClose++;
    if (char === ']') bracketsToClose--;
  }

  let repaired = text;
  if (inString) {
    repaired += '"';
  }

  while (bracesToClose > 0) {
    repaired += '}';
    bracesToClose--;
  }
  while (bracketsToClose > 0) {
    repaired += ']';
    bracketsToClose--;
  }

  try {
    const parsed = JSON.parse(repaired);
    return { parsed, isTruncated: true };
  } catch (e) {
    throw new Error('Failed to repair truncated JSON response.');
  }
}

/**
 * Auto-layout engine to prevent vertical overlapping and ensure sections and frames adapt their heights to wrapped text.
 */
function autoLayout(elements: CanvasElement[]): CanvasElement[] {
  // Group children by parentId
  const childrenMap = new Map<string | undefined, CanvasElement[]>();
  elements.forEach(el => {
    const group = childrenMap.get(el.parentId) || [];
    group.push(el);
    childrenMap.set(el.parentId, group);
  });

  function getEstimatedHeight(el: CanvasElement): number {
    if (el.type === 'text' && el.text) {
      const fontSize = el.fontSize || 16;
      const estCharWidth = fontSize * 0.52;
      const totalWidth = el.text.length * estCharWidth;
      const lines = Math.ceil(totalWidth / Math.max(100, el.width));
      const lineHeight = fontSize * 1.35;
      return lines * lineHeight;
    }
    return el.height || 0;
  }

  const elMap = new Map<string, CanvasElement>(elements.map(el => [el.id, { ...el }]));

  // Helper to get depth of an element (number of parent ancestors)
  const depthMap = new Map<string, number>();
  function getDepth(id: string): number {
    if (depthMap.has(id)) return depthMap.get(id)!;
    const el = elements.find(e => e.id === id);
    if (!el || !el.parentId) {
      depthMap.set(id, 0);
      return 0;
    }
    const d = 1 + getDepth(el.parentId);
    depthMap.set(id, d);
    return d;
  }

  // Sort parent groups by depth in descending order (deepest first)
  // This ensures that child containers are resized and padded BEFORE their parent containers are measured.
  const sortedParentIds = Array.from(childrenMap.keys())
    .filter((id): id is string => !!id)
    .sort((a, b) => getDepth(b) - getDepth(a));

  // Step 1: Prevent overlap inside each container starting from the deepest leaves
  sortedParentIds.forEach(parentId => {
    const parent = elMap.get(parentId);
    // Skip root page-root frame (handled in Step 2)
    if (parent && (!parent.parentId && parent.type === 'frame')) {
      return;
    }

    const children = childrenMap.get(parentId) || [];
    const sorted = [...children].sort((a, b) => a.y - b.y);
    const offsets = new Map<string, number>();
    sorted.forEach(el => offsets.set(el.id, 0));

    // Resolve overlaps
    for (let i = 0; i < sorted.length; i++) {
      const currentId = sorted[i].id;
      const current = elMap.get(currentId);
      if (!current) continue;
      
      const currentHeight = getEstimatedHeight(current);
      const currentBottom = current.y + (offsets.get(currentId) || 0) + currentHeight;

      for (let j = i + 1; j < sorted.length; j++) {
        const nextId = sorted[j].id;
        const next = elMap.get(nextId);
        if (!next) continue;

        const overlapX = Math.max(current.x, next.x) < Math.min(current.x + current.width, next.x + next.width);
        
        if (overlapX) {
          const nextTop = next.y + (offsets.get(nextId) || 0);
          const minGap = 20;
          if (nextTop < currentBottom + minGap) {
            const pushAmount = (currentBottom + minGap) - nextTop;
            offsets.set(nextId, (offsets.get(nextId) || 0) + pushAmount);
          }
        }
      }
    }

    // Apply offsets and calculate the parent's content boundary
    let maxBottom = 0;
    sorted.forEach(child => {
      const live = elMap.get(child.id);
      if (live) {
        live.y += offsets.get(child.id) || 0;
        const height = getEstimatedHeight(live);
        if (live.y + height > maxBottom) {
          maxBottom = live.y + height;
        }
      }
    });

    // Expand parent height if children overflow it
    if (parent && maxBottom + 40 > parent.height) {
      parent.height = maxBottom + 40; // Add 40px padding at the bottom of the container
    }
  });

  // Step 2: Stack all section-level elements vertically
  // Root page is the only frame that doesn't have a parentId
  const pageRoot = elements.find(el => !el.parentId && el.type === 'frame');
  if (pageRoot) {
    const rootChildren = elements.filter(el => el.parentId === pageRoot.id);
    const sortedSections = rootChildren
      .map(el => elMap.get(el.id))
      .filter((el): el is CanvasElement => !!el)
      .sort((a, b) => a.y - b.y);

    let currentY = 0;
    sortedSections.forEach(section => {
      section.y = currentY;
      currentY += section.height;
    });

    // Update root page-root height to match the sum of sections
    const liveRoot = elMap.get(pageRoot.id);
    if (liveRoot) {
      liveRoot.height = currentY;
    }
  }

  return Array.from(elMap.values());
}

export type DeviceType = 'desktop' | 'tablet' | 'mobile';

const DEVICE_SPECS: Record<DeviceType, { width: number; label: string }> = {
  desktop: { width: 1440, label: 'Desktop (1440px)' },
  tablet:  { width: 768,  label: 'Tablet (768px)'   },
  mobile:  { width: 375,  label: 'Mobile (375px)'   },
};

/**
 * Call the LLM API to generate a full-page section-based design
 */
export async function generateDesignWithAI(
  prompt: string,
  brandKit: BrandKit,
  onProgress: (status: string) => void,
  deviceType: DeviceType = 'desktop'
): Promise<{ elements: CanvasElement[]; isTruncated: boolean }> {
  onProgress('Assembling context and system prompts...');

  const { width } = DEVICE_SPECS[deviceType];
  const pagePadding  = deviceType === 'mobile' ? 20 : deviceType === 'tablet' ? 40 : 80;
  const contentWidth = width - pagePadding * 2;

  // Pre-compute responsive column rules BEFORE the template literal
  // (multi-line strings inside ${} expressions break template literals)
  const cardCol3W = Math.floor((contentWidth - 48) / 3);
  const cardCol2W = Math.floor((contentWidth - 24) / 2);
  const responsiveRules: string = deviceType === 'mobile'
    ? `   - Single column layout. Stack all cards vertically. Card width = ${contentWidth}px. Font sizes: h1=32, h2=24, body=15, small=13`
    : deviceType === 'tablet'
    ? `   - Two-column layout for feature cards. Card width = ${cardCol2W}px each. Font sizes: h1=40, h2=28, body=16, small=14`
    : `   - Three-column layout for feature cards. Card width = ${cardCol3W}px each. Font sizes: h1=56, h2=36, body=18, small=14. Hero: left text column (width=520) + right visual column (width=480)`;

  const systemPrompt = `You are an expert UI/UX designer generating FULL-PAGE, SECTION-BASED layouts for DesignFlow AI.
Return ONLY a raw JSON object. No markdown, no explanation, no text outside the JSON.

JSON schema:
  "elements": [
    {
      "id": "unique-kebab-case-id",
      "type": "frame" | "rectangle" | "ellipse" | "text" | "button" | "input" | "card" | "image" | "icon",
      "name": "Human readable name",
      "x": number,
      "y": number,
      "width": number,
      "height": number,
      "fill": "#hexcolor or transparent",
      "borderRadius": number (optional),
      "borderWidth": number (optional),
      "borderColor": "#hex" (optional),
      "opacity": number 0-1 (optional),
      "text": "string" (optional),
      "fontSize": number (optional),
      "fontWeight": "400"|"600"|"700"|"800" (optional),
      "color": "#hex" (optional),
      "textAlign": "left"|"center"|"right" (optional),
      "parentId": "parent-element-id" (optional),
      "imageUrl": "string" (optional, required if type is image),
      "iconName": "string" (optional, required if type is icon. Must be a valid FontAwesome icon name starting with 'Fa', e.g., 'FaRocket', 'FaHeart', 'FaStar', 'FaCog', 'FaUser', 'FaSearch', 'FaChevronRight', 'FaPlay', 'FaEnvelope', 'FaPhone', 'FaMapMarkerAlt', 'FaGlobe', 'FaLaptop', 'FaMobileAlt', 'FaChartBar', 'FaCloud', 'FaCode', 'FaBell')
    }
  ]
}

=== DEVICE TARGET ===
Device: ${deviceType.toUpperCase()} — Page width: ${width}px
Horizontal page padding: ${pagePadding}px each side
Content column width: ${contentWidth}px

=== CRITICAL LAYOUT RULES ===
1. ROOT PAGE FRAME: Create ONE root frame with id "page-root", type "frame", x=0, y=0, width=${width}, height= (total sum of all section heights), fill="${brandKit.backgroundColor}". This is the full page.

2. SECTIONS: Build the page as stacked full-width SECTIONS inside page-root. Each section is a "rectangle" or "frame" child with:
   - x=0, width=${width} (full width, no horizontal margin on the section background itself)
   - y = cumulative offset from previous sections
   - height = enough for its content (min 200px, hero sections 500-700px)
   - parentId = "page-root"

3. SECTION CONTENT: All text, buttons, cards inside a section must have:
   - parentId = that section's id
   - x starting at ${pagePadding} from left (content padding)
   - Aligned neatly: titles centered or left, subtitles below with 16-24px gap, buttons below subtitle with 32-48px gap
   - Adequate line-height spacing: leave at least 16px between every element vertically

4. TYPICAL PAGE STRUCTURE (adapt for the prompt):
   - Navbar section: height=72, full-width background bar, logo text/icon left, nav links right
   - Hero section: height=560, large headline (fontSize 48-64), subheadline (fontSize 18-20), 1-2 CTA buttons, visual element or image placeholder rectangle on right
   - Features section: height=480, section heading centered, then 2-3 feature cards side by side
   - Testimonials or Stats section: height=320, stats or quote cards in a row
   - CTA / Banner section: height=240, centered headline + button on brand primary background
   - Footer section: height=120, links and copyright text
   Adjust section count based on the user's prompt topic.

5. SPACING PRECISION:
   - Headings with large font sizes (fontSize >= 32) will wrap to multiple lines. For any heading text (especially the main Hero headline), you MUST:
     1. Set its height to a very generous value (e.g. 180 to 240) to accommodate the wrapped lines.
     2. Calculate the vertical offset of the next element from the bottom of this large height boundary (e.g., if heading y is 100 and height is 180, place the subtext at y=300 or more). This is CRITICAL to prevent vertical overlapping/overlying.
   - Between heading and subtext: 20px to 32px vertical gap (accounting for height)
   - Between subtext and button: 32px to 48px vertical gap
   - Between section title and cards: 40px vertical gap
   - Between cards horizontally: 24px gap
   - Card internal padding: 24px on all sides
   - All text must be fully inside its container (check x + width <= parent width - ${pagePadding})

6. RESPONSIVE COLUMN LOGIC for ${deviceType}:
${responsiveRules}

7. BRAND KIT TOKENS (use these exact hex values):
   - Primary color: "${brandKit.primaryColor}" -> CTA buttons, active states, highlights
   - Secondary color: "${brandKit.secondaryColor}" -> badges, icons, success states
   - Background: "${brandKit.backgroundColor}" -> page and section backgrounds
   - Card background: "${brandKit.cardColor}" -> feature cards, input fields
   - Text color: "${brandKit.textColor}" -> headings and body
   - Border radius: ${brandKit.borderRadius}px -> buttons, cards, inputs

8. DO NOT overlap elements. Every child element must fit inside its parent's bounds.
9. Generate REALISTIC content - real feature names, realistic button labels, actual taglines.
10. The total height of page-root must equal the sum of all section heights exactly.
11. NATIVE IMAGE ELEMENTS: When using type="image", you MUST specify a valid "imageUrl" property. Use high-quality, professional, and topic-relevant Unsplash images. Examples:
    - Tech/Software UI: https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=600&q=80 (Analytics) or https://images.unsplash.com/photo-1551434678-e076c223a692?auto=format&fit=crop&w=600&q=80 (Team/Tech)
    - Corporate/Marketing: https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=600&q=80
    - Products/E-commerce: https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=600&q=80
    - Landscape/Nature: https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=600&q=80
12. NATIVE ICON ELEMENTS: When using type="icon", you MUST specify a valid "iconName" property starting with "Fa", and set "fill" to "transparent" and "color" to the desired icon color hex. Use icons for logo badges, feature indicators, checkmarks, stats counters, etc.`;

  const userMessage = `Generate a complete, full-page ${deviceType} layout for: "${prompt}". Use the brand kit. Follow all layout rules exactly.`;

  const estPromptTokens = Math.ceil((systemPrompt.length + userMessage.length) / 3.8);
  const dynamicMaxTokens = Math.max(4096, 8192 - estPromptTokens - 150);

  const requestOptions = {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${API_KEY}`
    },
    body: JSON.stringify({
      model: MODEL_NAME,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user',   content: userMessage }
      ],
      max_tokens: dynamicMaxTokens,
      temperature: 0.15
    })
  };

  try {
    let response;
    try {
      // Attempt 1: Proxied via Vite dev server
      response = await fetch('/v1/chat/completions', requestOptions);
    } catch (e) {
      console.warn("Vite Proxy fetch failed, attempting direct fetch...");
      // Attempt 2: Direct call to server
      response = await fetch('https://llm.codegnan.ai/v1/chat/completions', requestOptions);
    }

    if (!response.ok) {
      throw new Error(`HTTP Error: ${response.status} ${response.statusText}`);
    }

    onProgress('Parsing model response...');
    const data = await response.json();
    const rawContent = data.choices?.[0]?.message?.content;
    if (!rawContent) {
      throw new Error('Empty response from model choice');
    }

    onProgress('Validating design schema...');
    const { parsed, isTruncated } = repairTruncatedJson(rawContent);

    if (parsed.elements && Array.isArray(parsed.elements)) {
      onProgress('Success! Rendering canvas elements...');

      // ── Pass 1: Build old-ID → new-ID mapping ─────────────────────────────
      // We MUST remap IDs first, then fix up all parentId references in pass 2.
      // Without this, parentId fields still point to the original model IDs
      // which no longer exist, silently breaking all parent-child nesting.
      const idMap: Record<string, string> = {};
      parsed.elements.forEach((el: any) => {
        idMap[el.id] = genId(el.type || 'ai');
      });

      // ── Pass 2: Remap both id and parentId ────────────────────────────────
      const remapped = parsed.elements.map((el: any) => ({
        ...el,
        id: idMap[el.id],
        // If parentId exists and is in our map, use the new ID.
        // If parentId references something outside the batch (rare), keep as-is.
        parentId: el.parentId
          ? (idMap[el.parentId] ?? el.parentId)
          : undefined,
      }));

      // ── Pass 2b: Convert absolute coordinates to relative coordinates ──────────
      // The AI generates a mix of absolute and relative coordinates.
      // Since our renderer nests children inside their parents (position: absolute),
      // we must convert any absolute child coordinates to be relative to their parent's origin.
      // We use a heuristic: if child.x >= parent.x (or child.y >= parent.y), the coordinate
      // is absolute, and we subtract the parent's absolute coordinate. Otherwise, it is already relative.
      const absCoords = new Map<string, { x: number; y: number }>();
      remapped.forEach((el: any) => {
        absCoords.set(el.id, { x: el.x, y: el.y });
      });

      const relativePositioned = remapped.map((el: any) => {
        if (el.parentId) {
          const parentAbs = absCoords.get(el.parentId);
          if (parentAbs) {
            let finalX = el.x;
            let finalY = el.y;

            if (el.x >= parentAbs.x) {
              finalX = el.x - parentAbs.x;
            }
            if (el.y >= parentAbs.y) {
              finalY = el.y - parentAbs.y;
            }

            return {
              ...el,
              x: finalX,
              y: finalY,
            };
          }
        }
        return el;
      });

      const laidOut = autoLayout(relativePositioned);

      // ── Pass 3: Offset top-level frames so they don't pile up at (0,0) ───
      // Find the bounding box of root frames and push them into visible canvas space
      const canvasStartX = 200;
      const canvasStartY = 80;
      let offsetApplied = false;
      const final = laidOut.map((el: any) => {
        if (!el.parentId && el.type === 'frame' && !offsetApplied) {
          offsetApplied = true;
          return { ...el, x: canvasStartX, y: canvasStartY };
        }
        return el;
      });

      return { elements: final, isTruncated };
    } else {
      throw new Error('Invalid JSON structure: missing elements array');
    }
  } catch (error) {
    console.error('AI generation failed, falling back to local generator:', error);
    onProgress('API connection error. Using local layout generator fallback...');
    await new Promise(resolve => setTimeout(resolve, 1200)); // Simulate generation feel
    return { elements: generateLocalFallback(prompt, brandKit), isTruncated: false };
  }
}

/**
 * Local generative fallback matching common design queries in case API is offline
 */
function generateLocalFallback(prompt: string, brandKit: BrandKit): CanvasElement[] {
  const p = prompt.toLowerCase();
  
  if (p.includes('login') || p.includes('sign in') || p.includes('signup') || p.includes('register')) {
    return createLoginScreenMock(brandKit);
  } else if (p.includes('pricing') || p.includes('plan') || p.includes('price')) {
    return createPricingMock(brandKit);
  } else if (p.includes('dashboard') || p.includes('stat') || p.includes('analytic')) {
    return createDashboardMock(brandKit);
  } else {
    // Default hero page mock
    return createHeroPageMock(prompt, brandKit);
  }
}

function createLoginScreenMock(brandKit: BrandKit): CanvasElement[] {
  const frameId = genId('frame');
  return [
    {
      id: frameId,
      type: 'frame',
      name: 'AI Generated Sign In',
      x: 350,
      y: 60,
      width: 320,
      height: 520,
      fill: brandKit.backgroundColor,
      borderRadius: brandKit.borderRadius,
      borderWidth: 1,
      borderColor: brandKit.primaryColor,
    },
    {
      id: genId('icon'),
      type: 'icon',
      name: 'Lock Icon Badge',
      x: 140,
      y: 25,
      width: 40,
      height: 40,
      fill: 'transparent',
      color: brandKit.primaryColor,
      iconName: 'FaLock',
      parentId: frameId
    },
    {
      id: genId('text'),
      type: 'text',
      name: 'Header Title',
      x: 30,
      y: 75,
      width: 260,
      height: 35,
      fill: 'transparent',
      text: 'Welcome Back',
      fontSize: 24,
      fontWeight: '700',
      color: brandKit.textColor,
      textAlign: 'center',
      parentId: frameId
    },
    {
      id: genId('text'),
      type: 'text',
      name: 'Header Subtitle',
      x: 30,
      y: 115,
      width: 260,
      height: 35,
      fill: 'transparent',
      text: 'Log in to your client workspace',
      fontSize: 13,
      fontWeight: '400',
      color: brandKit.id === 'sleek-dark' ? '#94a3b8' : '#64748b',
      textAlign: 'center',
      parentId: frameId
    },
    // Email Box
    {
      id: genId('text'),
      type: 'text',
      name: 'Email Label',
      x: 30,
      y: 170,
      width: 260,
      height: 20,
      fill: 'transparent',
      text: 'Email Address',
      fontSize: 12,
      fontWeight: '600',
      color: brandKit.textColor,
      parentId: frameId
    },
    {
      id: genId('input'),
      type: 'input',
      name: 'Email Input',
      x: 30,
      y: 195,
      width: 260,
      height: 45,
      fill: brandKit.cardColor,
      borderRadius: brandKit.borderRadius,
      text: 'user@company.com',
      color: brandKit.id === 'sleek-dark' ? '#94a3b8' : '#475569',
      parentId: frameId
    },
    // Password Box
    {
      id: genId('text'),
      type: 'text',
      name: 'Password Label',
      x: 30,
      y: 260,
      width: 260,
      height: 20,
      fill: 'transparent',
      text: 'Password',
      fontSize: 12,
      fontWeight: '600',
      color: brandKit.textColor,
      parentId: frameId
    },
    {
      id: genId('input'),
      type: 'input',
      name: 'Password Input',
      x: 30,
      y: 285,
      width: 260,
      height: 45,
      fill: brandKit.cardColor,
      borderRadius: brandKit.borderRadius,
      text: '••••••••••••',
      color: brandKit.id === 'sleek-dark' ? '#64748b' : '#94a3b8',
      parentId: frameId
    },
    // Button CTA
    {
      id: genId('button'),
      type: 'button',
      name: 'Login CTA Button',
      x: 30,
      y: 365,
      width: 260,
      height: 48,
      fill: brandKit.primaryColor,
      borderRadius: brandKit.borderRadius,
      text: 'Access Portal',
      fontSize: 14,
      fontWeight: '600',
      color: '#ffffff',
      parentId: frameId
    },
    // Secondary Link
    {
      id: genId('text'),
      type: 'text',
      name: 'Forgot Password Link',
      x: 30,
      y: 435,
      width: 260,
      height: 20,
      fill: 'transparent',
      text: 'Reset credentials',
      fontSize: 12,
      fontWeight: '500',
      color: brandKit.primaryColor,
      textAlign: 'center',
      parentId: frameId
    }
  ];
}

function createPricingMock(brandKit: BrandKit): CanvasElement[] {
  const frameId = genId('frame');
  const kitOffset = brandKit.borderRadius;
  return [
    {
      id: frameId,
      type: 'frame',
      name: 'AI Generated Pricing Table',
      x: 100,
      y: 50,
      width: 900,
      height: 520,
      fill: brandKit.backgroundColor,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: brandKit.primaryColor,
    },
    {
      id: genId('text'),
      type: 'text',
      name: 'Header Title',
      x: 50,
      y: 40,
      width: 800,
      height: 40,
      fill: 'transparent',
      text: 'Simple, Transparent Pricing Plans',
      fontSize: 28,
      fontWeight: '700',
      color: brandKit.textColor,
      textAlign: 'center',
      parentId: frameId
    },
    {
      id: genId('text'),
      type: 'text',
      name: 'Header Sub',
      x: 50,
      y: 85,
      width: 800,
      height: 30,
      fill: 'transparent',
      text: 'No credit card required. Upgrade or downgrade at any time.',
      fontSize: 14,
      fontWeight: '400',
      color: brandKit.id === 'sleek-dark' ? '#94a3b8' : '#64748b',
      textAlign: 'center',
      parentId: frameId
    },
    // Card 1: Starter
    {
      id: genId('card'),
      type: 'card',
      name: 'Starter Tier Card',
      x: 50,
      y: 150,
      width: 250,
      height: 320,
      fill: brandKit.cardColor,
      borderRadius: kitOffset,
      borderWidth: 1,
      borderColor: brandKit.id === 'sleek-dark' ? '#334155' : '#e2e8f0',
      parentId: frameId
    },
    {
      id: genId('icon'),
      type: 'icon',
      name: 'Starter Icon',
      x: 75,
      y: 172,
      width: 24,
      height: 24,
      fill: 'transparent',
      color: brandKit.secondaryColor,
      iconName: 'FaBoxOpen',
      parentId: frameId
    },
    {
      id: genId('text'),
      type: 'text',
      name: 'Starter Name',
      x: 108,
      y: 175,
      width: 130,
      height: 25,
      fill: 'transparent',
      text: 'Starter Plan',
      fontSize: 16,
      fontWeight: '600',
      color: brandKit.textColor,
      parentId: frameId
    },
    {
      id: genId('text'),
      type: 'text',
      name: 'Starter Price',
      x: 75,
      y: 210,
      width: 200,
      height: 35,
      fill: 'transparent',
      text: '$19 /mo',
      fontSize: 24,
      fontWeight: '700',
      color: brandKit.textColor,
      parentId: frameId
    },
    // Starter check lines
    {
      id: genId('icon'),
      type: 'icon',
      name: 'Starter Check 1',
      x: 75,
      y: 262,
      width: 14,
      height: 14,
      fill: 'transparent',
      color: brandKit.secondaryColor,
      iconName: 'FaCheck',
      parentId: frameId
    },
    {
      id: genId('text'),
      type: 'text',
      name: 'Starter Feature 1',
      x: 96,
      y: 260,
      width: 140,
      height: 20,
      fill: 'transparent',
      text: '5 design workspaces',
      fontSize: 12,
      color: brandKit.id === 'sleek-dark' ? '#94a3b8' : '#475569',
      parentId: frameId
    },
    {
      id: genId('icon'),
      type: 'icon',
      name: 'Starter Check 2',
      x: 75,
      y: 292,
      width: 14,
      height: 14,
      fill: 'transparent',
      color: brandKit.secondaryColor,
      iconName: 'FaCheck',
      parentId: frameId
    },
    {
      id: genId('text'),
      type: 'text',
      name: 'Starter Feature 2',
      x: 96,
      y: 290,
      width: 140,
      height: 20,
      fill: 'transparent',
      text: '2 collaborators limit',
      fontSize: 12,
      color: brandKit.id === 'sleek-dark' ? '#94a3b8' : '#475569',
      parentId: frameId
    },
    {
      id: genId('icon'),
      type: 'icon',
      name: 'Starter Check 3',
      x: 75,
      y: 322,
      width: 14,
      height: 14,
      fill: 'transparent',
      color: brandKit.secondaryColor,
      iconName: 'FaCheck',
      parentId: frameId
    },
    {
      id: genId('text'),
      type: 'text',
      name: 'Starter Feature 3',
      x: 96,
      y: 320,
      width: 140,
      height: 20,
      fill: 'transparent',
      text: 'Basic export rules',
      fontSize: 12,
      color: brandKit.id === 'sleek-dark' ? '#94a3b8' : '#475569',
      parentId: frameId
    },
    {
      id: genId('button'),
      type: 'button',
      name: 'Starter CTA',
      x: 75,
      y: 380,
      width: 200,
      height: 40,
      fill: brandKit.id === 'sleek-dark' ? '#334155' : '#cbd5e1',
      borderRadius: kitOffset,
      text: 'Select Starter',
      fontSize: 13,
      fontWeight: '600',
      color: brandKit.textColor,
      parentId: frameId
    },
    // Card 2: Professional (Active)
    {
      id: genId('card'),
      type: 'card',
      name: 'Pro Tier Card',
      x: 325,
      y: 130, // Standout offset
      width: 250,
      height: 350,
      fill: brandKit.id === 'sleek-dark' ? '#1e1b4b' : '#f5f3ff',
      borderRadius: kitOffset,
      borderWidth: 2,
      borderColor: brandKit.primaryColor,
      parentId: frameId
    },
    {
      id: genId('icon'),
      type: 'icon',
      name: 'Pro Icon',
      x: 350,
      y: 157,
      width: 24,
      height: 24,
      fill: 'transparent',
      color: brandKit.primaryColor,
      iconName: 'FaRocket',
      parentId: frameId
    },
    {
      id: genId('text'),
      type: 'text',
      name: 'Pro Name',
      x: 382,
      y: 160,
      width: 130,
      height: 25,
      fill: 'transparent',
      text: 'Professional',
      fontSize: 18,
      fontWeight: '700',
      color: brandKit.primaryColor,
      parentId: frameId
    },
    {
      id: genId('text'),
      type: 'text',
      name: 'Pro Price',
      x: 350,
      y: 195,
      width: 200,
      height: 35,
      fill: 'transparent',
      text: '$49 /mo',
      fontSize: 28,
      fontWeight: '700',
      color: brandKit.textColor,
      parentId: frameId
    },
    // Pro check lines
    {
      id: genId('icon'),
      type: 'icon',
      name: 'Pro Check 1',
      x: 350,
      y: 247,
      width: 14,
      height: 14,
      fill: 'transparent',
      color: brandKit.primaryColor,
      iconName: 'FaCheck',
      parentId: frameId
    },
    {
      id: genId('text'),
      type: 'text',
      name: 'Pro Feature 1',
      x: 371,
      y: 245,
      width: 170,
      height: 20,
      fill: 'transparent',
      text: 'Unlimited workspaces',
      fontSize: 12,
      color: brandKit.textColor,
      parentId: frameId
    },
    {
      id: genId('icon'),
      type: 'icon',
      name: 'Pro Check 2',
      x: 350,
      y: 277,
      width: 14,
      height: 14,
      fill: 'transparent',
      color: brandKit.primaryColor,
      iconName: 'FaCheck',
      parentId: frameId
    },
    {
      id: genId('text'),
      type: 'text',
      name: 'Pro Feature 2',
      x: 371,
      y: 275,
      width: 170,
      height: 20,
      fill: 'transparent',
      text: 'Live collaboration cursors',
      fontSize: 12,
      color: brandKit.textColor,
      parentId: frameId
    },
    {
      id: genId('icon'),
      type: 'icon',
      name: 'Pro Check 3',
      x: 350,
      y: 307,
      width: 14,
      height: 14,
      fill: 'transparent',
      color: brandKit.primaryColor,
      iconName: 'FaCheck',
      parentId: frameId
    },
    {
      id: genId('text'),
      type: 'text',
      name: 'Pro Feature 3',
      x: 371,
      y: 305,
      width: 170,
      height: 20,
      fill: 'transparent',
      text: `${MODEL_NAME} AI generation`,
      fontSize: 12,
      color: brandKit.textColor,
      parentId: frameId
    },
    {
      id: genId('icon'),
      type: 'icon',
      name: 'Pro Check 4',
      x: 350,
      y: 337,
      width: 14,
      height: 14,
      fill: 'transparent',
      color: brandKit.primaryColor,
      iconName: 'FaCheck',
      parentId: frameId
    },
    {
      id: genId('text'),
      type: 'text',
      name: 'Pro Feature 4',
      x: 371,
      y: 335,
      width: 170,
      height: 20,
      fill: 'transparent',
      text: 'React + Tailwind export',
      fontSize: 12,
      color: brandKit.textColor,
      parentId: frameId
    },
    {
      id: genId('button'),
      type: 'button',
      name: 'Pro CTA',
      x: 350,
      y: 395,
      width: 200,
      height: 42,
      fill: brandKit.primaryColor,
      borderRadius: kitOffset,
      text: 'Upgrade to Pro',
      fontSize: 13,
      fontWeight: '600',
      color: '#ffffff',
      parentId: frameId
    },
    // Card 3: Enterprise
    {
      id: genId('card'),
      type: 'card',
      name: 'Enterprise Tier Card',
      x: 600,
      y: 150,
      width: 250,
      height: 320,
      fill: brandKit.cardColor,
      borderRadius: kitOffset,
      borderWidth: 1,
      borderColor: brandKit.id === 'sleek-dark' ? '#334155' : '#e2e8f0',
      parentId: frameId
    },
    {
      id: genId('icon'),
      type: 'icon',
      name: 'Enterprise Icon',
      x: 625,
      y: 172,
      width: 24,
      height: 24,
      fill: 'transparent',
      color: brandKit.textColor,
      iconName: 'FaBuilding',
      parentId: frameId
    },
    {
      id: genId('text'),
      type: 'text',
      name: 'Enterprise Name',
      x: 658,
      y: 175,
      width: 130,
      height: 25,
      fill: 'transparent',
      text: 'Enterprise',
      fontSize: 16,
      fontWeight: '600',
      color: brandKit.textColor,
      parentId: frameId
    },
    {
      id: genId('text'),
      type: 'text',
      name: 'Enterprise Price',
      x: 625,
      y: 210,
      width: 200,
      height: 35,
      fill: 'transparent',
      text: 'Custom Quote',
      fontSize: 24,
      fontWeight: '700',
      color: brandKit.textColor,
      parentId: frameId
    },
    // Enterprise check lines
    {
      id: genId('icon'),
      type: 'icon',
      name: 'Enterprise Check 1',
      x: 625,
      y: 262,
      width: 14,
      height: 14,
      fill: 'transparent',
      color: brandKit.textColor,
      iconName: 'FaCheck',
      parentId: frameId
    },
    {
      id: genId('text'),
      type: 'text',
      name: 'Enterprise Feature 1',
      x: 646,
      y: 260,
      width: 140,
      height: 20,
      fill: 'transparent',
      text: 'Dedicated models',
      fontSize: 12,
      color: brandKit.id === 'sleek-dark' ? '#94a3b8' : '#475569',
      parentId: frameId
    },
    {
      id: genId('icon'),
      type: 'icon',
      name: 'Enterprise Check 2',
      x: 625,
      y: 292,
      width: 14,
      height: 14,
      fill: 'transparent',
      color: brandKit.textColor,
      iconName: 'FaCheck',
      parentId: frameId
    },
    {
      id: genId('text'),
      type: 'text',
      name: 'Enterprise Feature 2',
      x: 646,
      y: 290,
      width: 140,
      height: 20,
      fill: 'transparent',
      text: 'Single Sign-On (SSO)',
      fontSize: 12,
      color: brandKit.id === 'sleek-dark' ? '#94a3b8' : '#475569',
      parentId: frameId
    },
    {
      id: genId('icon'),
      type: 'icon',
      name: 'Enterprise Check 3',
      x: 625,
      y: 322,
      width: 14,
      height: 14,
      fill: 'transparent',
      color: brandKit.textColor,
      iconName: 'FaCheck',
      parentId: frameId
    },
    {
      id: genId('text'),
      type: 'text',
      name: 'Enterprise Feature 3',
      x: 646,
      y: 320,
      width: 140,
      height: 20,
      fill: 'transparent',
      text: 'SLA 99.9% guarantee',
      fontSize: 12,
      color: brandKit.id === 'sleek-dark' ? '#94a3b8' : '#475569',
      parentId: frameId
    },
    {
      id: genId('button'),
      type: 'button',
      name: 'Enterprise CTA',
      x: 625,
      y: 380,
      width: 200,
      height: 40,
      fill: brandKit.id === 'sleek-dark' ? '#334155' : '#cbd5e1',
      borderRadius: kitOffset,
      text: 'Contact Sales',
      fontSize: 13,
      fontWeight: '600',
      color: brandKit.textColor,
      parentId: frameId
    }
  ];
}

function createDashboardMock(brandKit: BrandKit): CanvasElement[] {
  const frameId = genId('frame');
  const radius = brandKit.borderRadius;
  return [
    {
      id: frameId,
      type: 'frame',
      name: 'AI Generated Analytics Dashboard',
      x: 200,
      y: 40,
      width: 880,
      height: 540,
      fill: brandKit.backgroundColor,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: brandKit.primaryColor,
    },
    // Top bar
    {
      id: genId('rectangle'),
      type: 'rectangle',
      name: 'Navigation Bar Background',
      x: 0,
      y: 0,
      width: 880,
      height: 60,
      fill: brandKit.cardColor,
      borderColor: brandKit.id === 'sleek-dark' ? '#334155' : '#e2e8f0',
      borderWidth: 1,
      parentId: frameId
    },
    {
      id: genId('icon'),
      type: 'icon',
      name: 'Console Icon',
      x: 30,
      y: 20,
      width: 20,
      height: 20,
      fill: 'transparent',
      color: brandKit.primaryColor,
      iconName: 'FaTerminal',
      parentId: frameId
    },
    {
      id: genId('text'),
      type: 'text',
      name: 'Logo Title',
      x: 60,
      y: 18,
      width: 200,
      height: 24,
      fill: 'transparent',
      text: 'DESIGNFLOW CONSOLE',
      fontSize: 14,
      fontWeight: '700',
      color: brandKit.primaryColor,
      parentId: frameId
    },
    // Stat Card 1
    {
      id: genId('card'),
      type: 'card',
      name: 'Stat Card: Views',
      x: 30,
      y: 90,
      width: 250,
      height: 120,
      fill: brandKit.cardColor,
      borderRadius: radius,
      parentId: frameId
    },
    {
      id: genId('icon'),
      type: 'icon',
      name: 'Views Icon',
      x: 230,
      y: 110,
      width: 24,
      height: 24,
      fill: 'transparent',
      color: brandKit.id === 'sleek-dark' ? '#94a3b8' : '#64748b',
      iconName: 'FaEye',
      parentId: frameId
    },
    {
      id: genId('text'),
      type: 'text',
      name: 'Stat Title 1',
      x: 50,
      y: 110,
      width: 170,
      height: 20,
      fill: 'transparent',
      text: 'Total Canvas Impressions',
      fontSize: 12,
      color: brandKit.id === 'sleek-dark' ? '#94a3b8' : '#64748b',
      parentId: frameId
    },
    {
      id: genId('text'),
      type: 'text',
      name: 'Stat Number 1',
      x: 50,
      y: 140,
      width: 210,
      height: 40,
      fill: 'transparent',
      text: '14,289 users',
      fontSize: 24,
      fontWeight: '700',
      color: brandKit.textColor,
      parentId: frameId
    },
    // Stat Card 2
    {
      id: genId('card'),
      type: 'card',
      name: 'Stat Card: Conversions',
      x: 310,
      y: 90,
      width: 250,
      height: 120,
      fill: brandKit.cardColor,
      borderRadius: radius,
      parentId: frameId
    },
    {
      id: genId('icon'),
      type: 'icon',
      name: 'Conversions Icon',
      x: 510,
      y: 110,
      width: 24,
      height: 24,
      fill: 'transparent',
      color: brandKit.secondaryColor,
      iconName: 'FaLightbulb',
      parentId: frameId
    },
    {
      id: genId('text'),
      type: 'text',
      name: 'Stat Title 2',
      x: 330,
      y: 110,
      width: 170,
      height: 20,
      fill: 'transparent',
      text: `AI Generations (${MODEL_NAME})`,
      fontSize: 12,
      color: brandKit.id === 'sleek-dark' ? '#94a3b8' : '#64748b',
      parentId: frameId
    },
    {
      id: genId('text'),
      type: 'text',
      name: 'Stat Number 2',
      x: 330,
      y: 140,
      width: 210,
      height: 40,
      fill: 'transparent',
      text: '8,421 cycles',
      fontSize: 24,
      fontWeight: '700',
      color: brandKit.secondaryColor,
      parentId: frameId
    },
    // Stat Card 3 (Primary Color background)
    {
      id: genId('card'),
      type: 'card',
      name: 'Stat Card: Active',
      x: 590,
      y: 90,
      width: 260,
      height: 120,
      fill: brandKit.primaryColor,
      borderRadius: radius,
      parentId: frameId
    },
    {
      id: genId('icon'),
      type: 'icon',
      name: 'Users Icon',
      x: 800,
      y: 110,
      width: 24,
      height: 24,
      fill: 'transparent',
      color: '#ffffff',
      iconName: 'FaUsers',
      parentId: frameId
    },
    {
      id: genId('text'),
      type: 'text',
      name: 'Stat Title 3',
      x: 610,
      y: 110,
      width: 180,
      height: 20,
      fill: 'transparent',
      text: 'Active Collaboration Sessions',
      fontSize: 12,
      color: '#ffffff',
      opacity: 0.8,
      parentId: frameId
    },
    {
      id: genId('text'),
      type: 'text',
      name: 'Stat Number 3',
      x: 610,
      y: 140,
      width: 220,
      height: 40,
      fill: 'transparent',
      text: '124 active',
      fontSize: 24,
      fontWeight: '700',
      color: '#ffffff',
      parentId: frameId
    },
    // Main Content Graph/Table placeholder
    {
      id: genId('rectangle'),
      type: 'rectangle',
      name: 'Main Activity Table Container',
      x: 30,
      y: 240,
      width: 820,
      height: 260,
      fill: brandKit.cardColor,
      borderRadius: radius,
      parentId: frameId
    },
    {
      id: genId('text'),
      type: 'text',
      name: 'Table header title',
      x: 50,
      y: 265,
      width: 780,
      height: 30,
      fill: 'transparent',
      text: 'Recent Team Project Activities',
      fontSize: 15,
      fontWeight: '600',
      color: brandKit.textColor,
      parentId: frameId
    },
    {
      id: genId('text'),
      type: 'text',
      name: 'Table Rows mock text',
      x: 50,
      y: 315,
      width: 780,
      height: 150,
      fill: 'transparent',
      text: `1. Landing Page Wireframe • Modified by Sarah (UX) • 2 mins ago\n2. Signin UI Redesign • Prompted via ${MODEL_NAME} • 15 mins ago\n3. Brand kit tokens updated • Applied by Admin • 1 hour ago`,
      fontSize: 13,
      fontWeight: '400',
      color: brandKit.id === 'sleek-dark' ? '#cbd5e1' : '#475569',
      parentId: frameId
    }
  ];
}

function createHeroPageMock(prompt: string, brandKit: BrandKit): CanvasElement[] {
  const frameId = genId('frame');
  const radius = brandKit.borderRadius;
  return [
    {
      id: frameId,
      type: 'frame',
      name: 'AI Generated Viewport',
      x: 200,
      y: 60,
      width: 880,
      height: 500,
      fill: brandKit.backgroundColor,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: brandKit.primaryColor,
    },
    {
      id: genId('icon'),
      type: 'icon',
      name: 'Hero Magic Icon',
      x: 80,
      y: 108,
      width: 20,
      height: 20,
      fill: 'transparent',
      color: brandKit.primaryColor,
      iconName: 'FaMagic',
      parentId: frameId
    },
    {
      id: genId('text'),
      type: 'text',
      name: 'Page Eyebrow',
      x: 108,
      y: 110,
      width: 300,
      height: 25,
      fill: 'transparent',
      text: 'AI POWERED PROTOTYPING',
      fontSize: 12,
      fontWeight: '700',
      color: brandKit.primaryColor,
      parentId: frameId
    },
    {
      id: genId('text'),
      type: 'text',
      name: 'Main Heading',
      x: 80,
      y: 145,
      width: 440,
      height: 90,
      fill: 'transparent',
      text: prompt.charAt(0).toUpperCase() + prompt.slice(1),
      fontSize: 30,
      fontWeight: '700',
      color: brandKit.textColor,
      parentId: frameId
    },
    {
      id: genId('text'),
      type: 'text',
      name: 'Heading Subtitle',
      x: 80,
      y: 250,
      width: 420,
      height: 60,
      fill: 'transparent',
      text: 'This visual frame was created dynamically based on your instructions. You can fully customize, edit layout rules, and export this component.',
      fontSize: 14,
      fontWeight: '400',
      color: brandKit.id === 'sleek-dark' ? '#94a3b8' : '#64748b',
      parentId: frameId
    },
    {
      id: genId('button'),
      type: 'button',
      name: 'Main Button',
      x: 80,
      y: 335,
      width: 160,
      height: 46,
      fill: brandKit.primaryColor,
      borderRadius: radius,
      text: 'Explore Workspace',
      fontSize: 13,
      fontWeight: '600',
      color: '#ffffff',
      parentId: frameId
    },
    {
      id: genId('button'),
      type: 'button',
      name: 'Secondary Button',
      x: 260,
      y: 335,
      width: 140,
      height: 46,
      fill: brandKit.cardColor,
      borderRadius: radius,
      text: 'Learn More',
      fontSize: 13,
      fontWeight: '600',
      color: brandKit.textColor,
      parentId: frameId
    },
    // Decorative visual block
    {
      id: genId('image'),
      type: 'image',
      name: 'Visual Display Card',
      x: 560,
      y: 100,
      width: 250,
      height: 300,
      fill: 'transparent',
      borderRadius: radius + 4,
      borderColor: brandKit.primaryColor,
      borderWidth: 1,
      imageUrl: 'https://images.unsplash.com/photo-1551434678-e076c223a692?auto=format&fit=crop&w=600&q=80',
      parentId: frameId
    },
    {
      id: genId('ellipse'),
      type: 'ellipse',
      name: 'Sphere Ornament',
      x: 635,
      y: 170,
      width: 100,
      height: 100,
      fill: brandKit.secondaryColor,
      opacity: 0.15,
      parentId: frameId
    }
  ];
}
