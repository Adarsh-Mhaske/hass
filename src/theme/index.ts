// =============================================
// HASS Design System - Theme Export
// =============================================

export { Colors } from './colors';
export { Typography } from './typography';
export { Spacing, Radius, TouchTarget, Shadow } from './spacing';

import { Colors } from './colors';
import { Typography } from './typography';
import { Spacing, Radius, TouchTarget, Shadow } from './spacing';

export const Theme = {
  colors: Colors,
  typography: Typography,
  spacing: Spacing,
  radius: Radius,
  touchTarget: TouchTarget,
  shadow: Shadow,
};

export default Theme;
