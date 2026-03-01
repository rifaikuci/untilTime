import { Dimensions } from "react-native";
const { width, height } = Dimensions.get("window");

export const COLORS = {
  primary: "#FF6B6B",
  primaryLight: "#FF8E8E",
  primaryDark: "#E84545",
  secondary: "#1A535C",
  secondaryLight: "#2B7A83",
  accent: "#FFE66D",

  black: "#1A1A2E",
  white: "#FFFFFF",
  lightGray: "#F3F4F6",
  lightGray2: "#F9FAFB",
  gray: "#9CA3AF",
  darkgray: "#4B5563",
  blue: "#3B82F6",
  yellow: "#F59E0B",
  lightBlue: "#60A5FA",
  darkgreen: "#10B981",
  peach: "#FF6B6B",
  purple: "#8B5CF6",
  red: "#EF4444",
};

export const SIZES = {
  // Spacing
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,

  // Border radius
  radiusSm: 8,
  radiusMd: 12,
  radiusLg: 16,
  radiusXl: 24,
  radiusFull: 9999,

  // Font sizes
  fontXs: 11,
  fontSm: 13,
  fontMd: 15,
  fontLg: 17,
  fontXl: 20,
  fontXxl: 24,
  fontDisplay: 48,

  // Layout
  baseContainerHorizontalMargin: width / 20,
  width,
  height,
};

export const SHADOWS = {
  small: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  medium: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 4,
  },
  large: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 16,
    elevation: 8,
  },
};
