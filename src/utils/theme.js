export const Colors = {
  primary:       '#1B6CA8',
  primaryDark:   '#0D4F80',
  primaryLight:  '#4A90D9',
  onPrimary:     '#FFFFFF',
  secondary:     '#5B8C5A',
  surface:       '#FFFFFF',
  surfaceVar:    '#F3F4F8',
  background:    '#F6F7FB',
  outline:       '#C8CAD4',
  outlineVar:    '#E4E5ED',
  onSurface:     '#1A1C22',
  onSurfaceVar:  '#44474F',
  onSurfaceDim:  '#8A8D96',
  error:         '#BA1A1A',
  errorContainer:'#FFDAD6',
  onError:       '#FFFFFF',
  correct:       '#2E7D32',
  correctBg:     '#E8F5E9',
  wrong:         '#C62828',
  wrongBg:       '#FFEBEE',
  goldAccent:    '#B8860B',
  goldBg:        '#FFF8E1',
  shadow:        'rgba(0,0,0,0.10)',
};

export const Typography = {
  displayMedium: { fontSize: 28, fontWeight: '600', letterSpacing: -0.3, color: Colors.onSurface },
  headlineMedium:{ fontSize: 22, fontWeight: '600', letterSpacing: -0.2, color: Colors.onSurface },
  headlineSmall: { fontSize: 18, fontWeight: '600', color: Colors.onSurface },
  titleLarge:    { fontSize: 16, fontWeight: '600', color: Colors.onSurface },
  titleMedium:   { fontSize: 15, fontWeight: '500', color: Colors.onSurface },
  bodyLarge:     { fontSize: 15, fontWeight: '400', color: Colors.onSurface },
  bodyMedium:    { fontSize: 14, fontWeight: '400', color: Colors.onSurfaceVar },
  bodySmall:     { fontSize: 12, fontWeight: '400', color: Colors.onSurfaceDim },
  labelLarge:    { fontSize: 14, fontWeight: '600', color: Colors.onSurface },
  labelSmall:    { fontSize: 11, fontWeight: '500', letterSpacing: 0.5, color: Colors.onSurfaceDim },
};

export const Spacing = {
  xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32,
};

export const Radius = {
  sm: 8, md: 12, lg: 16, xl: 24, full: 999,
};

export const Shadow = {
  sm: { shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 4, elevation: 2 },
  md: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.10, shadowRadius: 8, elevation: 4 },
  lg: { shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.14, shadowRadius: 16, elevation: 8 },
};
