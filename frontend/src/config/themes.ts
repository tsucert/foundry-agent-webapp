import {
  type BrandVariants,
  createDarkTheme,
  createLightTheme,
  type Theme,
} from "@fluentui/react-components";

// Certarus Core ramp. Slot 80 is the light-theme primary (#789d4a).
// Slot 110 is the lime used for dark-theme accents (#b7db57).
const brandColors: BrandVariants = {
  10: "#081208",
  20: "#101c0c",
  30: "#1a2c12",
  40: "#243c18",
  50: "#314e20",
  60: "#42662a",
  70: "#5a8238",
  80: "#789d4a",
  90: "#8aaf58",
  100: "#9cbf64",
  110: "#b7db57",
  120: "#c6e478",
  130: "#d5ed9a",
  140: "#e5efc6",
  150: "#f0f6dc",
  160: "#f7fbef",
};

const certarusFont = {
  fontFamilyBase: '"Raleway", "Segoe UI", sans-serif',
  fontFamilyNumeric: '"Raleway", "Segoe UI", sans-serif',
};

export const lightTheme: Theme = {
  ...createLightTheme(brandColors),
  ...certarusFont,
  colorNeutralBackground2: "#e5efc6",
  colorNeutralBackground2Hover: "#d7e8ae",
  colorNeutralStroke1: "#b7db57",
  colorNeutralStroke2: "#cfe6a0",
};

export const darkTheme: Theme = {
  ...createDarkTheme(brandColors),
  ...certarusFont,
  colorBrandForeground1: brandColors[110],
  colorBrandForeground2: brandColors[120],
  colorBrandForegroundLink: brandColors[110],
  colorNeutralBackground1: "#585858",
  colorNeutralBackground2: "#242424",
  colorNeutralBackground3: "#333333",
  colorNeutralForeground1: "#ffffff",
  colorNeutralForeground2: "#e8f5c8",
  colorNeutralForeground3: "#b7db57",
  colorNeutralStroke1: "#000000",
};
