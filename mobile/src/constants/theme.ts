import { HighlightColor } from '../types/bible';

export interface AppColors {
  background: string;
  surface: string;
  surfaceElevated: string;
  border: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  primary: string;
  primarySoft: string;
  primaryText: string;
  accent: string;
  danger: string;
  tabBar: string;
  highlights: Record<HighlightColor, { bg: string; swatch: string; label: string }>;
}

export const LIGHT_COLORS: AppColors = {
  background: '#FBF8F1',
  surface: '#FFFFFF',
  surfaceElevated: '#F4EFE4',
  border: '#E6DEC8',
  text: '#1F1B16',
  textSecondary: '#5A5043',
  textMuted: '#8B7F6E',
  primary: '#7C4A1E',
  primarySoft: '#F3E7D7',
  primaryText: '#FFFFFF',
  accent: '#B57B2C',
  danger: '#B91C1C',
  tabBar: '#FFFFFF',
  highlights: {
    amber: { bg: '#FEF3C7', swatch: '#F59E0B', label: 'Âmbar' },
    emerald: { bg: '#D1FAE5', swatch: '#10B981', label: 'Verde' },
    sky: { bg: '#DBEAFE', swatch: '#3B82F6', label: 'Azul' },
    rose: { bg: '#FFE4E6', swatch: '#F43F5E', label: 'Rosa' },
    violet: { bg: '#EDE9FE', swatch: '#8B5CF6', label: 'Lavanda' },
  },
};

export const DARK_COLORS: AppColors = {
  background: '#141210',
  surface: '#1E1B18',
  surfaceElevated: '#282420',
  border: '#342E28',
  text: '#F5EFE6',
  textSecondary: '#C5B8A5',
  textMuted: '#8E8272',
  primary: '#D49B54',
  primarySoft: '#312618',
  primaryText: '#1A140E',
  accent: '#E3B36B',
  danger: '#EF4444',
  tabBar: '#191614',
  highlights: {
    amber: { bg: '#4A3611', swatch: '#F59E0B', label: 'Âmbar' },
    emerald: { bg: '#123A2B', swatch: '#10B981', label: 'Verde' },
    sky: { bg: '#153152', swatch: '#3B82F6', label: 'Azul' },
    rose: { bg: '#4B1826', swatch: '#F43F5E', label: 'Rosa' },
    violet: { bg: '#301E54', swatch: '#8B5CF6', label: 'Lavanda' },
  },
};

export const HIGHLIGHT_ORDER: HighlightColor[] = ['amber', 'emerald', 'sky', 'rose', 'violet'];

export const FONT_SIZE_MIN = 15;
export const FONT_SIZE_MAX = 26;
export const FONT_SIZE_DEFAULT = 18;
