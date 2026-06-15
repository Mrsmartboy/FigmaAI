export type ElementType = 'frame' | 'rectangle' | 'ellipse' | 'text' | 'button' | 'input' | 'card' | 'image' | 'icon';

export interface CanvasElement {
  id: string;
  type: ElementType;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fill: string;
  borderRadius?: number;
  borderWidth?: number;
  borderColor?: string;
  opacity?: number;
  text?: string;
  fontSize?: number;
  fontWeight?: string;
  color?: string;
  textAlign?: 'left' | 'center' | 'right';
  layoutMode?: 'none' | 'vertical' | 'horizontal';
  itemSpacing?: number;
  padding?: number;
  parentId?: string;
  children?: CanvasElement[];
  hidden?: boolean;
  locked?: boolean;
  imageUrl?: string;
  iconName?: string;
}

export interface BrandKit {
  id: string;
  name: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  backgroundColor: string;
  cardColor: string;
  textColor: string;
  borderRadius: number;
  padding: number;
  fontFamily: string;
}

export interface Comment {
  id: string;
  elementId?: string;
  x: number;
  y: number;
  author: string;
  avatar: string;
  text: string;
  timestamp: string;
  resolved: boolean;
}

export interface Collaborator {
  id: string;
  name: string;
  color: string;
  x: number;
  y: number;
  activeElementId?: string;
}
